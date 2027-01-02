/**
 * Pure view-model helpers for the orders and quotations screens: DTO in, render-ready shape out. No fetch, no DOM,
 * no stores. Money is integer paise everywhere except the form fields, which a person types in rupees.
 */
import { noteSign } from '#lib/utils/debit-note-sign.ts';
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import type {
	TableCell,
	TableColumn,
	TableFooterRow
} from '#lib/components/data/LinesTable.svelte';
import { businessInstant } from '#lib/utils/business-time.ts';
import { formatBps, formatMoney } from '#lib/utils/format.ts';
import { stateText } from '#lib/utils/gst-states.ts';
import { bpsToPercent, paiseToRupees, percentToBps, rupeesToPaise } from '#lib/utils/money.ts';
import { documentNumber, serverSearchText } from '#lib/utils/search-text.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import { ORDER_STATE_LABEL as SHARED_ORDER_STATE_LABEL } from '#lib/utils/wire-labels.ts';
import {
	CUSTOMER_SEARCH_MIN,
	orderStateSchema,
	quotationStateSchema,
	type CreditNote,
	type CreditNoteForm,
	type CreditNoteLineForm,
	type Invoice,
	type LineItem,
	type ListOrdersParams,
	type ListQuotationsParams,
	type MintCreditNoteBody,
	type OrderDto,
	type OrderState,
	type PackOrderForm,
	type Payment,
	type QuotationDiscount,
	type QuotationDto,
	type QuotationLineForm,
	type QuotationState
} from './schemas';

// ── Money ───────────────────────────────────────────────────────────

export interface Totals {
	subtotal_paise: number;
	tax_paise: number;
	grand_total_paise: number;
}

/**
 * The editor's LIVE PREVIEW of a quote's totals, by Go's rule (`common/gsttax`): each head per line on the taxable
 * value, rounded half up. The preview cannot know the place of supply, so it works the heads of a supply within the
 * state (CGST + SGST, each half the rate); an interstate quote differs by at most a paisa a line. Every saved
 * quotation carries Go's own totals (`QuotationDto`), which the list and the detail show; this sum is only for lines
 * still being typed.
 */
export function lineTotals(
	lines: ReadonlyArray<{ quantity: number; unit_sale_paise: number; gst_rate_bps: number }>
): Totals {
	let subtotal = 0;
	let tax = 0;
	for (const l of lines) {
		const taxable = l.quantity * l.unit_sale_paise;
		subtotal += taxable;
		// one head is taxable x rate / 2, half up; every factor is a non-negative integer
		tax += 2 * Math.floor((taxable * l.gst_rate_bps + 10_000) / 20_000);
	}
	return { subtotal_paise: subtotal, tax_paise: tax, grand_total_paise: subtotal + tax };
}

/**
 * Go's sale rate of a line: the list rate less the discount AMOUNT rounded DOWN to the paisa (the quotation's
 * `PriceLine`, APR-M2), so the sale rate never implies more than the stated discount (199 paise at 5% sells at 190,
 * never 189). The editor's preview only; the saved line carries Go's own figure.
 */
export function saleRatePaise(listRatePaise: number, discountBps: number): number {
	return listRatePaise - Math.floor((listRatePaise * discountBps) / 10_000);
}

/** The typed rate of a line in paise, 0 when the line takes a discount instead. */
const typedRatePaise = (l: Pick<QuotationLineForm, 'rate_rupees'>): number =>
	l.rate_rupees > 0 ? rupeesToPaise(l.rate_rupees) : 0;

/**
 * A line's discount in basis points as Go will measure it: the typed percent, or for a typed rate the part of the
 * list rate it leaves off, rounded UP to the basis point (Go's `PriceLine`), so a typed rate never reads smaller.
 */
export function lineDiscountBps(l: QuotationLineForm): number {
	const rate = typedRatePaise(l);
	if (rate === 0 || l.list_rate_paise <= 0) return percentToBps(l.discount_pct);
	if (rate >= l.list_rate_paise) return 0;
	return Math.ceil(((l.list_rate_paise - rate) * 10_000) / l.list_rate_paise);
}

/**
 * The line Go takes: the product, how many, and the discount, or a typed rate in place of the discount (where the
 * company allows it and the caller may type one). Every other price is the product master's.
 */
export function lineFormToRequest(l: QuotationLineForm): {
	product_id: string;
	quantity: number;
	discount_bps?: number;
	unit_rate_paise?: number;
	scheme_id?: string;
} {
	const base = {
		product_id: l.product_id,
		quantity: l.quantity,
		...(l.scheme_id && l.scheme_id !== 'none' ? { scheme_id: l.scheme_id } : {})
	};
	const rate = typedRatePaise(l);
	if (rate > 0) return { ...base, unit_rate_paise: rate };
	const bps = percentToBps(l.discount_pct);
	return {
		...base,
		...(bps > 0 ? { discount_bps: bps } : {})
	};
}

/** A line being typed, priced the way Go will price it, for the live totals. */
export function lineFormPreview(l: QuotationLineForm): {
	quantity: number;
	unit_sale_paise: number;
	gst_rate_bps: number;
} {
	const rate = typedRatePaise(l);
	return {
		quantity: l.quantity,
		unit_sale_paise:
			rate > 0 ? rate : saleRatePaise(l.list_rate_paise, percentToBps(l.discount_pct)),
		gst_rate_bps: l.gst_rate_bps
	};
}

/** The largest line discount of the lines being typed: what a quotation's discount is measured as. */
export const maxDiscountBps = (lines: readonly QuotationLineForm[]): number =>
	lines.reduce((most, l) => Math.max(most, lineDiscountBps(l)), 0);

/** The lines table of an order, a quotation or an invoice: what, how many, at what price, the GST on it, the amount. */
export const LINE_TABLE_COLUMNS: readonly TableColumn[] = [
	{ label: 'Item' },
	{ label: 'Qty', figure: true },
	{ label: 'Price', figure: true },
	{ label: 'GST', figure: true },
	{ label: 'Amount', figure: true }
];

export const lineTableRows = (items: readonly LineItem[]): TableCell[][] =>
	items.map((i) => [
		// the product's HSN (stamped by Go when the line was priced) is on the line, as it is on the printed invoice
		{ text: i.description ?? i.sku, sub: i.hsn ? `${i.sku} · HSN ${i.hsn}` : i.sku },
		// free units: Go sends them as shipped quantity less a discount, or named apart (`pricing.scheme_valuation`)
		i.display_quantity ??
			(i.free_quantity ? `${i.quantity} + ${i.free_quantity} free` : i.quantity),
		formatMoney(i.unit_sale_paise),
		formatBps(i.gst_rate_bps),
		i.scheme_discount_paise
			? {
					text: formatMoney(i.quantity * i.unit_sale_paise),
					sub: `Scheme discount ${formatMoney(i.scheme_discount_paise)}`
				}
			: formatMoney(i.quantity * i.unit_sale_paise)
	]);

/** The tax heads of a record Go priced (quotation, order, invoice): CGST + SGST within the state, IGST between states. */
export interface TaxHeads {
	cgst_paise: number;
	sgst_paise: number;
	igst_paise: number;
	round_off_paise: number;
}

/**
 * `totals` are Go's own figures: the record carries them, so they are shown as sent and never re-added from the lines.
 * A record with Go's heads names them (IGST for a supply between states, else CGST and SGST) and any round-off; the
 * editor's preview has no heads and says GST.
 */
export const lineTableFooter = (totals: Totals & Partial<TaxHeads>): TableFooterRow[] => [
	{ label: 'Subtotal', value: formatMoney(totals.subtotal_paise) },
	...(totals.cgst_paise === undefined
		? [{ label: 'GST', value: formatMoney(totals.tax_paise) }]
		: headRows({ ...totals, cgst_paise: totals.cgst_paise })),
	...roundOffRow(totals.round_off_paise),
	{ label: 'Total', value: formatMoney(totals.grand_total_paise), strong: true }
];

/** Go's heads as it named them: IGST for a supply between states, else CGST and SGST. */
const headRows = (h: Partial<TaxHeads> & Pick<TaxHeads, 'cgst_paise'>): TableFooterRow[] =>
	(h.igst_paise ?? 0) > 0
		? [{ label: 'IGST', value: formatMoney(h.igst_paise) }]
		: [
				{ label: 'CGST', value: formatMoney(h.cgst_paise) },
				{ label: 'SGST', value: formatMoney(h.sgst_paise) }
			];
const roundOffRow = (paise: number | undefined): TableFooterRow[] =>
	paise ? [{ label: 'Round off', value: formatMoney(paise) }] : [];

/** Where the supply is made, from the record's place-of-supply code (Go always names it, BFF 5k): the state's name. */
export const placeOfSupplyText = (record: { place_of_supply: string }): string =>
	stateText(record.place_of_supply);

/** The invoice's HSN summary (the GSTR-1 table 12), from the rows Go stored with it: UQC and quantity included. */
export const TAX_SUMMARY_COLUMNS: readonly TableColumn[] = [
	{ label: 'HSN' },
	{ label: 'UQC' },
	{ label: 'Qty', figure: true },
	{ label: 'GST', figure: true },
	{ label: 'Taxable', figure: true },
	{ label: 'CGST', figure: true },
	{ label: 'SGST', figure: true },
	{ label: 'IGST', figure: true },
	{ label: 'Tax', figure: true }
];

export const taxSummaryRows = (lines: Invoice['tax_lines']): TableCell[][] =>
	lines.map((l) => [
		l.hsn_code,
		l.uqc,
		l.quantity,
		formatBps(l.gst_rate_bps),
		formatMoney(l.taxable_value_paise),
		formatMoney(l.cgst_paise),
		formatMoney(l.sgst_paise),
		formatMoney(l.igst_paise),
		formatMoney(l.tax_amount_paise)
	]);

// ── Credit notes by line and head (GOR-I6) ──────────────────────────

/**
 * An invoice line a credit note may still credit: what it is, how many at what rate, and what it still stands for.
 * With a `batch_id` it is goods returned from that batch, `qty` the packs the batch shipped.
 */
export interface CreditLineChoice {
	value: string;
	label: string;
	line: number;
	batch_id?: string;
	/** The batch's free packs: they come back with no money. */
	free?: boolean;
	qty: number;
	rate_paise: number;
	open_paise: number;
}

const itemName = (i: Pick<LineItem, 'description' | 'sku'>): string => i.description || i.sku;

/**
 * The invoice's lines with what each still stands for in taxable value (the line less what the notes already issued
 * credited on it), and each shipped batch with the packs not yet returned. Returned goods stay offered after the value
 * is used up: they still go back to stock. Go stays the judge (a line past either is 422).
 */
export function creditLineChoices(
	invoice: Pick<Invoice, 'items'>,
	notes: ReadonlyArray<Pick<CreditNote, 'lines' | 'kind' | 'reversed'>>
): CreditLineChoice[] {
	const credited = new Map<number, number>();
	// packs already returned, by line, `line:batch`, and `line:free`
	const returned = new Map<string, number>();
	const add = (key: string, qty: number) => returned.set(key, (returned.get(key) ?? 0) + qty);
	// a reversed note and the debit note that took it back credit and return nothing
	const standing = notes.filter((n) => !n.reversed && n.kind !== 'debit_note');
	for (const l of standing.flatMap((n) => n.lines)) {
		credited.set(l.line, (credited.get(l.line) ?? 0) + l.taxable_value_paise);
		for (const r of l.returns) {
			add(`${l.line}:${r.batch_id}`, r.qty);
			add(r.free ? `${l.line}:free` : `${l.line}`, r.qty);
		}
	}
	return invoice.items.flatMap((item, line) => {
		const value: CreditLineChoice = {
			value: String(line),
			label: `${itemName(item)} · ${item.quantity} × ${formatMoney(item.unit_sale_paise)}`,
			line,
			qty: item.quantity,
			rate_paise: item.unit_sale_paise,
			open_paise: item.quantity * item.unit_sale_paise - (credited.get(line) ?? 0)
		};
		const billedLeft = item.quantity - (returned.get(`${line}`) ?? 0);
		const freeLeft = (item.free_quantity ?? 0) - (returned.get(`${line}:free`) ?? 0);
		const returns = (item.batches ?? []).flatMap((b) => {
			const key = `${line}:${b.batch_id}`;
			const batchLeft = b.quantity - (returned.get(key) ?? 0);
			const choice = { ...value, batch_id: b.batch_id };
			const name = `${itemName(item)} · return`;
			return [
				{
					...choice,
					value: key,
					label: `${name} batch ${b.batch_number} (${b.quantity} shipped)`,
					qty: Math.min(batchLeft, billedLeft)
				},
				{
					...choice,
					value: `${key}:free`,
					label: `${name} free packs of batch ${b.batch_number}`,
					qty: Math.min(batchLeft, freeLeft),
					free: true
				}
			].filter((c) => c.qty > 0);
		});
		return value.open_paise > 0 ? [value, ...returns] : returns;
	});
}

/** A picked line as the form holds it: nothing returned or credited yet. */
export const creditLineForm = (c: CreditLineChoice): CreditNoteLineForm => ({
	line: c.line,
	label: c.label,
	qty: c.qty,
	rate_paise: c.rate_paise,
	open_paise: c.open_paise,
	batch_id: c.batch_id,
	free: c.free,
	condition: 'saleable',
	packs: undefined,
	value_rupees: 0
});

/**
 * Go's body: the reason, and each invoice line once (Go refuses a line named twice) with either its taxable value in
 * paise or the batches its goods came back from: returned units carry their own value, and Go refuses a typed one
 * beside them. Lines go in the order of their first row (`creditSentRow`).
 */
export function toCreditNoteBody(v: CreditNoteForm): MintCreditNoteBody {
	const lines = new Map<number, MintCreditNoteBody['lines'][number]>();
	for (const l of v.lines) {
		const sent = lines.get(l.line) ?? { line: l.line };
		if (l.batch_id)
			(sent.returns ??= []).push({
				batch_id: l.batch_id,
				qty: l.packs ?? 0,
				condition: l.condition,
				...(l.free && { free: true })
			});
		else sent.taxable_value_paise = rupeesToPaise(l.value_rupees);
		lines.set(l.line, sent);
	}
	return { reason: v.reason, lines: [...lines.values()] };
}

/** The form row a sent line's refusal is said on: the first row of the `sent`-th invoice line. */
export function creditSentRow(v: CreditNoteForm, sent: number): number {
	const line = [...new Set(v.lines.map((l) => l.line))][sent];
	return v.lines.findIndex((l) => l.line === line);
}

/** A credit note's lines, printed as Go stamped them: the item and its HSN, the rate and each head. */
export const CREDIT_NOTE_COLUMNS: readonly TableColumn[] = [
	{ label: 'Item' },
	{ label: 'GST', figure: true },
	{ label: 'Taxable', figure: true },
	{ label: 'CGST', figure: true },
	{ label: 'SGST', figure: true },
	{ label: 'IGST', figure: true }
];

export const creditNoteRows = (
	note: Pick<CreditNote, 'lines' | 'kind'>,
	items: ReadonlyArray<Pick<LineItem, 'description' | 'sku'>>
): TableCell[][] =>
	note.lines.map((l) => {
		const money = (paise: number) => formatMoney(noteSign(note) * paise);
		const item = items[l.line];
		return [
			{
				text: item ? itemName(item) : `Line ${l.line + 1}`,
				sub: [
					`HSN ${l.hsn_code}`,
					...l.returns.map((r) => `${r.qty} returned, ${r.condition}`)
				].join(' · ')
			},
			formatBps(l.gst_rate_bps),
			money(l.taxable_value_paise),
			money(l.cgst_paise),
			money(l.sgst_paise),
			money(l.igst_paise)
		];
	});

/** The note's own totals, as Go sent them: taxable value, its heads, the round-off it took, and what it credits. */
export const creditNoteFooter = (
	n: Pick<
		CreditNote,
		| 'taxable_value_paise'
		| 'cgst_paise'
		| 'sgst_paise'
		| 'igst_paise'
		| 'round_off_paise'
		| 'amount_paise'
		| 'kind'
	>
): TableFooterRow[] => {
	const sign = noteSign(n);
	return [
		{ label: 'Taxable value', value: formatMoney(sign * n.taxable_value_paise) },
		...headRows({
			cgst_paise: sign * n.cgst_paise,
			sgst_paise: sign * n.sgst_paise,
			igst_paise: sign * n.igst_paise
		}),
		...roundOffRow(sign * n.round_off_paise),
		{ label: 'Total', value: formatMoney(sign * n.amount_paise), strong: true }
	];
};

/** A saved line back into the editor (a revision starts from the quote as it stands). */
export function itemToLineForm(i: LineItem): QuotationLineForm {
	return {
		product_id: i.product_id,
		sku: i.sku,
		description: i.description,
		quantity: i.quantity,
		// a typed rate comes back as the rate it was, not as the discount Go measured from it
		discount_pct: i.rate_overridden ? 0 : bpsToPercent(i.discount_bps),
		list_rate_paise: i.list_rate_paise ?? i.unit_sale_paise,
		gst_rate_bps: i.gst_rate_bps,
		rate_rupees: i.rate_overridden ? paiseToRupees(i.unit_sale_paise) : 0,
		...(i.scheme_id ? { scheme_id: i.scheme_id } : {})
	};
}

// ── The discount against the caller's limit ─────────────────────────

/** What the quotation detail says about its discount, and whether the rep may ask for approval. */
export interface DiscountTrayVm {
	/** the StatusTray tone (`Alert variant="tray"`) */
	tone: 'warning' | 'info' | 'neutral' | 'danger';
	title: string;
	body: string;
	/** "Ask for approval" (above the limit, nothing pending or approved for this revision) */
	mayAsk: boolean;
	/** the request to open in the Approvals app, when there is one */
	requestId?: string;
}

/**
 * The tray of a draft whose discount is above the caller's own limit, or `null` when the discount is within it.
 * Go ties an approval to one revision: a revised quote needs its own.
 */
export function discountTray(
	q: Pick<QuotationDto, 'state'> & { discount?: QuotationDiscount }
): DiscountTrayVm | null {
	const d = q.discount;
	if (!d || q.state !== 'draft' || d.bps <= d.limit_bps) return null;
	const over = `${formatBps(d.bps)} is above your ${formatBps(d.limit_bps)} limit.`;
	switch (d.approval?.state) {
		case 'pending':
			return {
				tone: 'info',
				title: 'Waiting for approval',
				body: `${over} Someone above you has been asked; the order can be made once they approve.`,
				mayAsk: false,
				requestId: d.approval.request_id
			};
		case 'approved':
			return {
				tone: 'neutral',
				title: 'Discount approved',
				body: `${formatBps(d.bps)} was approved for this revision. You can make the order.`,
				mayAsk: false,
				requestId: d.approval.request_id
			};
		case 'rejected':
			return {
				tone: 'danger',
				title: 'Discount not approved',
				body: d.approval.decision_reason
					? `${over} Reason given: ${d.approval.decision_reason}`
					: over,
				mayAsk: true,
				requestId: d.approval.request_id
			};
		default:
			return {
				tone: 'warning',
				title: 'Needs approval',
				body: `${over} Ask someone above you to approve it before the order is made.`,
				mayAsk: true
			};
	}
}

/**
 * What the payment rows of an order add up to: a payment received adds; a refund, a cheque returned and money moved to
 * the customer's account (`transfer_out`) subtract. A hand token is no payment row: it is a receipt (`order.token`).
 */
export function paidTotal(payments: ReadonlyArray<Pick<Payment, 'kind' | 'amount_paise'>>): number {
	return payments.reduce(
		(sum, p) => sum + (p.kind === 'full' ? p.amount_paise : -p.amount_paise),
		0
	);
}

/** The token receipt an order has taken or is taking: it holds money although it is no payment row. */
const tokenHeld = (token: OrderDto['token']): number =>
	token?.kind === 'receipt' && (token.earmark === 'pending' || token.earmark === 'held')
		? token.amount_paise
		: 0;

/**
 * What the customer has paid on an order. Before the invoice it is the token (a receipt the order holds, or takes by
 * event) and the payment rows (cheque money). Once invoiced it is Go's own: the cheque money (`received_paise`) and the
 * customer credit applied to the invoice (`applied_in_paise`, a token receipt included). `undefined` when the caller
 * cannot know it (no receivable once invoiced; the payments are not read yet).
 */
export function orderPaid(
	order: Pick<OrderDto, 'receivable' | 'token'> & { state?: OrderDto['state'] },
	invoiced: boolean,
	payments: ReadonlyArray<Pick<Payment, 'kind' | 'amount_paise'>> | undefined
): number | undefined {
	// a cancelled order's money is settled by its cancellation: no figure of paid or due is stated for it
	if (order.state === 'cancelled') return undefined;
	if (invoiced)
		return order.receivable
			? order.receivable.received_paise + order.receivable.applied_in_paise
			: undefined;
	return payments ? tokenHeld(order.token) + paidTotal(payments) : undefined;
}

/**
 * What the customer still owes, never below nothing (APR-I9). Once the order is invoiced it is Go's own figure, the
 * order read's `receivable.outstanding_paise` (billed less what was received, applied, credited and written off, plus
 * any bounce charges): the web never re-computes Go's receivables. Before the invoice nothing can be credited or written
 * off, so it is the order's total less what was paid (`orderPaid`). `undefined` when the caller cannot know it.
 */
export function amountDue(
	order: Pick<OrderDto, 'grand_total_paise' | 'receivable' | 'token'> & {
		state?: OrderDto['state'];
	},
	invoiced: boolean,
	payments: ReadonlyArray<Pick<Payment, 'kind' | 'amount_paise'>> | undefined
): number | undefined {
	if (order.state === 'cancelled') return undefined;
	if (invoiced) {
		return order.receivable ? Math.max(0, order.receivable.outstanding_paise) : undefined;
	}
	const paid = orderPaid(order, false, payments);
	return paid === undefined ? undefined : Math.max(0, order.grand_total_paise - paid);
}

/** The bounce charges inside what is due (GOR-M14), said beside it: Go's figure, never added here. */
export const chargesNote = (
	receivable: Pick<NonNullable<OrderDto['receivable']>, 'charges_paise'> | undefined
): string =>
	receivable && receivable.charges_paise > 0
		? ` (incl. ${formatMoney(receivable.charges_paise)} bounce charges)`
		: '';

const PAYMENT_KIND_LABEL: Record<Payment['kind'], string> = {
	full: 'Payment',
	refund: 'Refund',
	cheque_return: 'Cheque returned',
	transfer_out: 'Kept as an advance',
	refund_reversal: 'Refund taken back'
};
export const paymentKindLabel = (kind: Payment['kind']): string => PAYMENT_KIND_LABEL[kind];

// ── Order state ─────────────────────────────────────────────────────

export const ORDER_STATE_LABEL: Record<OrderState, string> = SHARED_ORDER_STATE_LABEL;

const ORDER_STATE_VARIANT: Record<OrderState, BadgeVariant> = {
	quotation_draft: 'neutral',
	quotation_approved: 'info',
	token_paid: 'info',
	confirmed: 'brand',
	packed: 'brand',
	invoiced: 'warning',
	dispatching: 'info',
	dispatched: 'warning',
	delivered: 'success',
	complete: 'success',
	cancelled: 'danger'
};
export const orderStateVariant = (s: OrderState): BadgeVariant => ORDER_STATE_VARIANT[s];

export interface OrderActions {
	cancel: boolean;
	/** Cancel is shown but cannot be pressed: Go refuses it while the dispatch is in flight (`order_dispatch_in_progress`) */
	cancelBlocked: boolean;
	/** money can be received against its invoice (customers pay before delivery): once it is invoiced */
	balance: boolean;
	creditNote: boolean;
}

const INVOICED_ON: ReadonlyArray<OrderState> = [
	'invoiced',
	'dispatching',
	'dispatched',
	'delivered',
	'complete'
];

/** Goods that left come back by a credit note, never by cancelling (Go: CheckCancel). */
const NO_CANCEL: ReadonlyArray<OrderState> = ['dispatched', 'delivered', 'complete', 'cancelled'];

/** The secondary actions: cancel until the goods leave, receipts and credit notes once invoiced. */
export function orderActions(state: OrderState): OrderActions {
	return {
		cancel: !NO_CANCEL.includes(state),
		cancelBlocked: state === 'dispatching',
		balance: INVOICED_ON.includes(state),
		creditNote: INVOICED_ON.includes(state)
	};
}

// ── Packing ─────────────────────────────────────────────────────────

/** The pack form to Go's body: kilograms as grams, the delivery day as 6 pm that day in India (the business clock). */
export function packBody(f: PackOrderForm): {
	carrier_name: string;
	box_count: number;
	weight_grams: number;
	expected_delivery_at?: string;
} {
	return {
		carrier_name: f.carrier_name.trim(),
		box_count: f.box_count,
		weight_grams: Math.round(f.weight_kg * 1000),
		expected_delivery_at: f.expected_delivery_date
			? businessInstant(f.expected_delivery_date, '18:00')
			: undefined
	};
}

// ── Quotation state ─────────────────────────────────────────────────

export const QUOTATION_STATE_LABEL: Record<QuotationState, string> = {
	draft: 'Draft',
	approved: 'Approved',
	rejected: 'Rejected'
};
const QUOTATION_STATE_VARIANT: Record<QuotationState, BadgeVariant> = {
	draft: 'warning',
	approved: 'success',
	rejected: 'danger'
};
export const quotationStateVariant = (s: QuotationState): BadgeVariant =>
	QUOTATION_STATE_VARIANT[s];

/** Only a draft can be revised, approved or rejected. */
export const isOpenQuotation = (q: Pick<QuotationDto, 'state'>): boolean => q.state === 'draft';

// ── The list query ──────────────────────────────────────────────────

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const day = (v: string | undefined) => (v && DAY.test(v) ? v : undefined);

/** The customer a link narrowed the list to: a lead id, or nothing (a hand-edited link is not sent to Go). */
export const customerLink = (raw: string | null | undefined): string | undefined =>
	raw && isUuid(raw) ? raw : undefined;

/** What the URL holds for either list; a range is its two ends (amounts in paise). */
export type RecordUrlFilters = {
	status?: string[];
	placed_from?: string;
	placed_to?: string;
	amount_min?: string;
	amount_max?: string;
	stock?: string;
	invoiced?: string;
	dispatched?: string;
	needs_approval?: string;
};

/** The owners and the team: page state, never in the URL. */
export type RecordPageFilters = {
	owner?: string[];
	team?: string;
};

const searchParams = (typed: string) => {
	const number = documentNumber(typed);
	return number ? { number } : { customer: serverSearchText(typed, CUSTOMER_SEARCH_MIN) };
};

const paise = (v?: string): number | undefined => (v && /^\d+$/.test(v) ? Number(v) : undefined);

const flag = (v?: string): boolean | undefined =>
	v === 'true' ? true : v === 'false' ? false : undefined;

/** The URL's states that are states of the list, or none. */
function states<T>(values: string[] | undefined, schema: { safeParse(v: string): { data?: T } }) {
	const known = (values ?? []).flatMap((v) => schema.safeParse(v).data ?? []);
	return known.length ? known : undefined;
}

/**
 * What both lists send besides their own filters. A value Go would answer with a 400 is read as absent (a hand-edited
 * link): a customer link that is no id, a day that is no day, a range that ends before it starts. Go's placed days are
 * UTC days (openapi), so a day picked in India starts at 05:30 local time. The customer name typed is asked only once
 * it meets Go's customer-search rule (`CUSTOMER_SEARCH_MIN`, the shared `serverSearchText`).
 */
function recordParams(
	f: RecordUrlFilters,
	customerLeadId?: string,
	typed = '',
	{ owner, team }: RecordPageFilters = {},
	sort?: string
) {
	let placed_from = day(f.placed_from);
	let placed_to = day(f.placed_to);
	if (placed_from && placed_to && placed_from > placed_to) placed_from = placed_to = undefined;
	let amount_min = paise(f.amount_min);
	let amount_max = paise(f.amount_max);
	if (amount_min !== undefined && amount_max !== undefined && amount_min > amount_max)
		amount_min = amount_max = undefined;
	return {
		customer_lead_id: customerLink(customerLeadId),
		...searchParams(typed),
		placed_from,
		placed_to,
		amount_min,
		amount_max,
		owner: owner?.length ? owner : undefined,
		team: team || undefined,
		sort
	};
}

export function orderListParams(
	f: RecordUrlFilters,
	customerLeadId?: string,
	typed?: string,
	page?: RecordPageFilters,
	sort?: string
): ListOrdersParams {
	return clean({
		status: states(f.status, orderStateSchema),
		stock: f.stock === 'short' ? ('short' as const) : undefined,
		invoiced: flag(f.invoiced),
		dispatched: flag(f.dispatched),
		...recordParams(f, customerLeadId, typed, page, sort)
	});
}

export function quotationListParams(
	f: RecordUrlFilters,
	customerLeadId?: string,
	typed?: string,
	page?: RecordPageFilters,
	sort?: string
): ListQuotationsParams {
	return clean({
		status: states(f.status, quotationStateSchema),
		needs_approval: flag(f.needs_approval),
		...recordParams(f, customerLeadId, typed, page, sort)
	});
}

function clean<T extends object>(o: T): T {
	return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

// ── List rows ───────────────────────────────────────────────────────

export interface RecordRowVm {
	id: string;
	title: string;
	sub: string;
	stateLabel: string;
	stateVariant: BadgeVariant;
	amount_paise: number;
	createdAt: string;
	/** Inventory could not hold all of the order's stock */
	stockShort?: boolean;
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** A record is named by its customer; Go sends `customer_name: ""` when the lead is gone, so its number names it then. */
export const recordTitle = (r: Pick<OrderDto, 'customer_name' | 'number_display'>): string =>
	r.customer_name || r.number_display;

export function orderRow(o: OrderDto): RecordRowVm {
	return {
		id: o.id,
		title: recordTitle(o),
		// an order sent back to quotation says its stock is still coming back (Go's `stock_release`)
		sub: o.stock_release ? `${o.number_display} · Releasing stock` : o.number_display,
		stateLabel: ORDER_STATE_LABEL[o.state],
		stateVariant: ORDER_STATE_VARIANT[o.state],
		amount_paise: o.grand_total_paise,
		createdAt: o.created_at,
		stockShort: o.stock_state === 'short'
	};
}

export function quotationRow(q: QuotationDto): RecordRowVm {
	return {
		id: q.id,
		title: recordTitle(q),
		sub: `${q.number_display} · Revision ${q.revision_number} · ${plural(q.items.length, 'line')}`,
		stateLabel: QUOTATION_STATE_LABEL[q.state],
		stateVariant: QUOTATION_STATE_VARIANT[q.state],
		amount_paise: q.grand_total_paise,
		createdAt: q.created_at
	};
}

// ── Cancelling an order ─────────────────────────────────────────────

/**
 * What cancelling does to the order's own records, by where it stands: stock held for it comes back before the invoice,
 * and an invoice whose goods have not left is reversed by a credit note. Said above the form; what happens to the money is Go's choice list (`held_money`), never decided here.
 */
export function cancelEffect(state: OrderState): string {
	if (state === 'invoiced' || state === 'dispatching')
		return 'Its invoice is reversed by a credit note.';
	return 'Stock held for it is released.';
}

/** The question over the money choice: what came in for the order, in Go's figure. */
export const heldMoneyHeading = (amountPaise: number): string =>
	amountPaise > 0
		? `${formatMoney(amountPaise)} has come in for this order`
		: 'Money has come in for this order';

/** Where a cheque with the company stands, in a word. */
export const CHEQUE_IN_HAND_LABEL: Readonly<Record<'in_hand' | 'deposited', string>> = {
	in_hand: 'In hand',
	deposited: 'Deposited'
};

/** Why a cancelled order's money did not move, as Go names it (`cancellation.failure_reason`). */
export const SETTLEMENT_FAILURE_TEXT: Readonly<Record<string, string>> = {
	refund_dated_before_money: "the refund's date is before the money came in",
	refund_exceeds_credit: 'more was asked than is left',
	refund_duplicate_reference: 'this reference is already used'
};
