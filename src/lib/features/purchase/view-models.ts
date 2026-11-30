/**
 * Pure transforms for the Purchase screens: no async, no DOM. Labels and badges for each document's state, one list
 * row per document, the forms' starting values, and the mapping from what a person types (rupees, calendar dates) to
 * Go's bodies (paise, ISO dates). Go decides every rule (GST split, three-way match, MSMED due date, cash limit); the
 * web only decides what to OFFER and what to call things.
 */
import type { FilterBarField } from '#lib/components/data/FilterBar.svelte';
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import type { NavRouteKey } from '#lib/config/nav.ts';
import type {
	TableCell,
	TableColumn,
	TableFooterRow
} from '#lib/components/data/LinesTable.svelte';
import { formatBps, formatDate, formatMoney } from '#lib/utils/format.ts';
import { expiryMonthEnd } from '#lib/utils/expiry-month.ts';
import { paiseToRupees, percentToBps, rupeesToPaise, bpsToPercent } from '#lib/utils/money.ts';
import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
import {
	SUPPLIER_KINDS,
	type Ageing,
	type BillBody,
	type BillLineForm,
	type ChallanBody,
	type ChallanReceiptBody,
	type DebitNoteBody,
	type MaterialBody,
	type OrderBody,
	type PaymentBody,
	type ReceiptBody,
	type SupplierBody,
	type BillRow,
	type Challan,
	type ChallanRow,
	type DebitNoteRow,
	type GoodsReceipt,
	type Material,
	type MaterialForm,
	type MaterialRow,
	type OrderLineForm,
	type OrderRow,
	type OrderState,
	type PayableRow,
	type PaymentForm,
	type PaymentRow,
	type PurchaseOrderDto,
	type ReceiptLineForm,
	type ReceiptRow,
	type Supplier,
	type SupplierForm,
	type SupplierRow,
	type adjustmentFormSchema,
	type billFormSchema,
	type challanFormSchema,
	type challanReceiptFormSchema,
	type debitNoteFormSchema,
	type orderFormSchema,
	type receiptFormSchema
} from './schemas';
import type { z } from 'zod';

type Form<S extends z.ZodType> = z.output<S>;

// ── The app's sections (its section nav) ────────────────────────────

/** A section of the Purchase app, by the name in its path (`/purchase/bills`). */
export type PurchaseSection =
	| 'orders'
	| 'receipts'
	| 'bills'
	| 'payables'
	| 'payments'
	| 'returns'
	| 'suppliers'
	| 'materials'
	| 'job-work';

export interface SectionMeta {
	id: PurchaseSection;
	/** its entry in `nav.ts` (the label, the access rule and the server guard live there) */
	navKey: NavRouteKey;
	label: string;
	/** what the rows are, plural, for the error line */
	noun: string;
	/** what the record pane is called */
	record: string;
	empty: { title: string; description: string };
	pick: { title: string; description: string };
}

export const SECTIONS: readonly SectionMeta[] = [
	{
		id: 'orders',
		navKey: 'purchaseOrders',
		label: 'Orders',
		noun: 'purchase orders',
		record: 'Purchase order',
		empty: {
			title: 'No purchase orders yet',
			description: 'An order to a manufacturer or supplier appears here.'
		},
		pick: {
			title: 'Pick a purchase order',
			description: 'Its lines, what came in and what is left open here.'
		}
	},
	{
		id: 'receipts',
		navKey: 'purchaseReceipts',
		label: 'Goods in',
		noun: 'goods receipts',
		record: 'Goods receipt',
		empty: {
			title: 'Nothing received yet',
			description: 'Goods booked in at the godown appear here, with their batches.'
		},
		pick: {
			title: 'Pick a goods receipt',
			description: 'Its batches, expiry and what is billed open here.'
		}
	},
	{
		id: 'bills',
		navKey: 'purchaseBills',
		label: 'Bills',
		noun: 'supplier bills',
		record: 'Supplier bill',
		empty: {
			title: 'No supplier bills yet',
			description:
				'Enter a bill against the goods you received; the GST input is worked out for you.'
		},
		pick: {
			title: 'Pick a bill',
			description: 'Its lines, GST by head and what is still to pay open here.'
		}
	},
	{
		id: 'payables',
		navKey: 'purchasePayables',
		label: 'Payables',
		noun: 'payables',
		record: 'Supplier bill',
		empty: { title: 'Nothing to pay', description: 'Every supplier bill is settled.' },
		pick: { title: 'Pick a bill', description: 'What is due and how late open here.' }
	},
	{
		id: 'payments',
		navKey: 'purchasePayments',
		label: 'Payments',
		noun: 'supplier payments',
		record: 'Supplier payment',
		empty: {
			title: 'No payments yet',
			description: 'A payment to a supplier appears here, with the bills it settled.'
		},
		pick: { title: 'Pick a payment', description: 'The bills it settled open here.' }
	},
	{
		id: 'returns',
		navKey: 'purchaseReturns',
		label: 'Returns',
		noun: 'returns to suppliers',
		record: 'Return to supplier',
		empty: {
			title: 'No returns yet',
			description: 'Expired or damaged goods you send back appear here as a debit note.'
		},
		pick: { title: 'Pick a return', description: 'Its lines and the supplier credit open here.' }
	},
	{
		id: 'suppliers',
		navKey: 'purchaseSuppliers',
		label: 'Suppliers',
		noun: 'suppliers',
		record: 'Supplier',
		empty: {
			title: 'No suppliers yet',
			description: 'Add the manufacturers and suppliers you buy from.'
		},
		pick: {
			title: 'Pick a supplier',
			description: 'Their details, what you owe and their ledger open here.'
		}
	},
	{
		id: 'materials',
		navKey: 'purchaseMaterials',
		label: 'Packing material',
		noun: 'packing materials',
		record: 'Packing material',
		empty: {
			title: 'No packing material yet',
			description: 'Cartons, labels and foils you hold as stock appear here.'
		},
		pick: { title: 'Pick a material', description: 'Its stock and every movement open here.' }
	},
	{
		id: 'job-work',
		navKey: 'purchaseJobWork',
		label: 'Job work',
		noun: 'job-work challans',
		record: 'Job-work challan',
		empty: {
			title: 'No challans yet',
			description: 'Material sent to a job worker appears here until it comes back.'
		},
		pick: {
			title: 'Pick a challan',
			description: 'What was sent, what came back and what is open here.'
		}
	}
];

const FALLBACK_SECTION: SectionMeta = {
	id: 'orders',
	navKey: 'purchaseOrders',
	label: 'Orders',
	noun: 'purchase orders',
	record: 'Purchase order',
	empty: { title: 'No purchase orders yet', description: '' },
	pick: { title: 'Pick a purchase order', description: '' }
};

export const sectionMeta = (id: PurchaseSection): SectionMeta =>
	SECTIONS.find((s) => s.id === id) ?? SECTIONS[0] ?? FALLBACK_SECTION;

// ── Filters of each list ────────────────────────────────────────────

/**
 * What Go's lists filter by, per section (the URL key is Go's query name). A `supplier` filter is the supplier the
 * document is with; a `flag` is on or absent. Go has no text search on these lists: the supplier filter is how a
 * person finds a supplier's documents.
 */
type FilterDef =
	| {
			key: string;
			label: string;
			kind: 'options';
			options: readonly { value: string; label: string }[];
	  }
	| { key: string; label: string; kind: 'flag' }
	| { key: string; label: string; kind: 'supplier' };

const ACTIVE_OPTIONS = [
	{ value: 'active', label: 'Active' },
	{ value: 'inactive', label: 'Inactive' }
] as const;
const supplierFilter: FilterDef = { key: 'supplier_id', label: 'Supplier', kind: 'supplier' };

export const SECTION_FILTERS: Readonly<Record<PurchaseSection, readonly FilterDef[]>> = {
	orders: [
		{
			key: 'view',
			label: 'Show',
			kind: 'options',
			options: [
				{ value: 'draft', label: 'Draft' },
				{ value: 'awaiting', label: 'Awaiting receipt' },
				{ value: 'received', label: 'Received' },
				{ value: 'short_closed', label: 'Closed short' },
				{ value: 'cancelled', label: 'Cancelled' }
			]
		},
		supplierFilter
	],
	receipts: [{ key: 'to_bill', label: 'Waiting to be billed', kind: 'flag' }, supplierFilter],
	bills: [supplierFilter],
	payables: [
		{
			key: 'bucket',
			label: 'How late',
			kind: 'options',
			options: [
				{ value: 'not_due', label: 'Not due yet' },
				{ value: '1_15', label: '1 to 15 days late' },
				{ value: '16_30', label: '16 to 30 days late' },
				{ value: '31_60', label: '31 to 60 days late' },
				{ value: 'over_60', label: 'Over 60 days late' }
			]
		},
		supplierFilter
	],
	payments: [supplierFilter],
	returns: [supplierFilter],
	suppliers: [
		{ key: 'active', label: 'Status', kind: 'options', options: ACTIVE_OPTIONS },
		{ key: 'kind', label: 'Kind', kind: 'options', options: SUPPLIER_KINDS }
	],
	materials: [{ key: 'active', label: 'Status', kind: 'options', options: ACTIVE_OPTIONS }],
	'job-work': [
		{ key: 'open', label: 'Still out with the worker', kind: 'flag' },
		{ key: 'job_worker_id', label: 'Job worker', kind: 'supplier' }
	]
};

/** What a list says when its filters match nothing. */
export const NO_MATCH = {
	title: 'Nothing matches these filters',
	description: 'Clear a filter to see more.'
};

/** The filter bar's fields for a section; the supplier choices are the company's suppliers. */
export function filterFields(
	section: PurchaseSection,
	suppliers: ReadonlyArray<{ id: string; name: string }>
): FilterBarField[] {
	return SECTION_FILTERS[section].map((d): FilterBarField => {
		if (d.kind === 'flag') return { key: d.key, label: d.label, type: 'boolean' };
		if (d.kind === 'supplier')
			return {
				key: d.key,
				label: d.label,
				type: 'select',
				options: suppliers.map((s) => ({ value: s.id, label: s.name }))
			};
		return { key: d.key, label: d.label, type: 'select', options: [...d.options] };
	});
}

/** The keys of a section's filters that name a supplier (the URL may hold any id; Go answers for it). */
export const supplierFilterKeys = (section: PurchaseSection): string[] =>
	SECTION_FILTERS[section].filter((d) => d.kind === 'supplier').map((d) => d.key);

/** The filters of a section, as the query Go takes (a flag is `true`, an absent one is not sent). */
export const filtersToQuery = (
	section: PurchaseSection,
	f: Record<string, string | undefined>
): Record<string, string | undefined> =>
	Object.fromEntries(SECTION_FILTERS[section].map((d) => [d.key, f[d.key] || undefined]));

// ── States ──────────────────────────────────────────────────────────

interface Tone {
	label: string;
	variant: BadgeVariant;
}

const ORDER_STATE: Readonly<Record<OrderState, Tone>> = {
	draft: { label: 'Draft', variant: 'neutral' },
	placed: { label: 'Placed', variant: 'info' },
	part_received: { label: 'Part received', variant: 'warning' },
	received: { label: 'Received', variant: 'success' },
	short_closed: { label: 'Closed short', variant: 'neutral' },
	cancelled: { label: 'Cancelled', variant: 'danger' }
};
export const orderTone = (state: string): Tone =>
	ORDER_STATE[state as OrderState] ?? { label: state, variant: 'neutral' };

const BILLING: Readonly<Record<string, Tone>> = {
	unbilled: { label: 'To bill', variant: 'warning' },
	part_billed: { label: 'Part billed', variant: 'info' },
	billed: { label: 'Billed', variant: 'success' }
};
export const billingTone = (b: string): Tone => BILLING[b] ?? { label: b, variant: 'neutral' };

/** A bill held for a rate that differs from the order: it waits for someone to accept it before it can be paid. */
export const reviewTone = (review: string): Tone =>
	review === 'needs_review'
		? { label: 'Rate differs', variant: 'warning' }
		: { label: 'Entered', variant: 'neutral' };

/** What is owing on a bill: settled, or how far past (or before) its due date. */
export function owingTone(b: { outstanding_paise: number }, daysPastDue?: number): Tone {
	if (b.outstanding_paise <= 0) return { label: 'Paid', variant: 'success' };
	if (daysPastDue !== undefined && daysPastDue > 0)
		return {
			label: `${daysPastDue} ${daysPastDue === 1 ? 'day' : 'days'} late`,
			variant: 'danger'
		};
	return { label: 'To pay', variant: 'info' };
}

export const challanTone = (state: string): Tone =>
	state === 'closed'
		? { label: 'Closed', variant: 'success' }
		: { label: 'Open', variant: 'warning' };

export const activeTone = (active: boolean): Tone =>
	active ? { label: 'Active', variant: 'success' } : { label: 'Inactive', variant: 'neutral' };

export const RETURN_REASON_LABEL: Readonly<Record<string, string>> = {
	expired: 'Expired',
	damaged: 'Damaged',
	short: 'Short supply',
	rate_difference: 'Rate difference'
};
export const KIND_LABEL: Readonly<Record<string, string>> = {
	manufacturer: 'Manufacturer',
	packing: 'Packing supplier',
	other: 'Supplier'
};
export const MOVEMENT_LABEL: Readonly<Record<string, string>> = {
	receipt: 'Goods in',
	job_work_out: 'Sent to job worker',
	job_work_in: 'Back from job worker',
	adjustment: 'Adjustment'
};
export const LEDGER_LABEL: Readonly<Record<string, string>> = {
	bill: 'Bill',
	payment: 'Payment',
	debit_note: 'Return'
};

/** A warning Go sends with a create (the document is saved either way). */
export const WARNING_COPY: Readonly<Record<string, string>> = {
	cash_over_limit:
		'Cash payments over ₹10,000 a day to one supplier are not allowed as a business expense (section 40A(3)). The payment is recorded.',
	past_sellable_cutoff:
		'Some of this stock is already too close to its expiry to sell. It was booked in; check the batch.'
};

// ── Rows ────────────────────────────────────────────────────────────

/** One row of any Purchase list: a title, a line under it, a date, an amount and a state badge. */
export interface PurchaseRowVm {
	id: string;
	title: string;
	sub: string;
	meta: string;
	amount?: string;
	badge: Tone;
}

const join = (...parts: Array<string | undefined | false>): string =>
	parts.filter(Boolean).join(' · ');
const qty = (n: number): string => n.toLocaleString('en-IN');

export const orderRow = (o: OrderRow): PurchaseRowVm => ({
	id: o.id,
	title: join(o.number, o.supplier_name),
	sub: o.expected_on ? `Expected ${formatDate(o.expected_on)}` : 'No date promised',
	meta: formatDate(o.created_at),
	amount: formatMoney(o.total_paise),
	badge: orderTone(o.state)
});

export const receiptRow = (r: ReceiptRow): PurchaseRowVm => ({
	id: r.id,
	title: join(r.number, r.supplier_name),
	sub: r.supplier_ref ? `Their ref ${r.supplier_ref}` : 'No supplier reference',
	meta: formatDate(r.received_on),
	badge: billingTone(r.billing)
});

export const billRow = (b: BillRow): PurchaseRowVm => ({
	id: b.id,
	title: join(b.number, b.supplier_name),
	sub: join(`Invoice ${b.invoice_no}`, `due ${formatDate(b.due_on)}`),
	meta: formatDate(b.bill_date),
	amount: formatMoney(b.outstanding_paise),
	badge: b.review === 'needs_review' ? reviewTone(b.review) : owingTone(b)
});

export const payableRow = (b: PayableRow): PurchaseRowVm => ({
	id: b.id,
	title: join(b.number, b.supplier_name),
	sub: join(`Invoice ${b.invoice_no}`, `due ${formatDate(b.due_on)}`),
	meta: formatDate(b.bill_date),
	amount: formatMoney(b.outstanding_paise),
	badge: owingTone(b, b.days_past_due)
});

export const paymentRow = (p: PaymentRow): PurchaseRowVm => ({
	id: p.id,
	title: join(p.number, p.supplier_name),
	sub: join(paymentMethodLabel(p.method), p.reference || undefined),
	meta: formatDate(p.paid_on),
	amount: formatMoney(p.amount_paise),
	badge:
		p.on_account_paise > 0
			? { label: `${formatMoney(p.on_account_paise)} on account`, variant: 'info' }
			: { label: 'Settled', variant: 'success' }
});

export const debitNoteRow = (n: DebitNoteRow): PurchaseRowVm => ({
	id: n.id,
	title: join(n.number, n.supplier_name),
	sub: RETURN_REASON_LABEL[n.reason] ?? n.reason,
	meta: formatDate(n.created_at),
	amount: formatMoney(n.amount_paise),
	badge: n.supplier_credit_ref
		? { label: 'Credited', variant: 'success' }
		: { label: 'Awaiting credit', variant: 'warning' }
});

export const supplierRow = (s: SupplierRow): PurchaseRowVm => ({
	id: s.id,
	title: s.name,
	sub: join(KIND_LABEL[s.kind] ?? s.kind, s.gstin, s.phone),
	meta: s.payment_terms_days ? `${s.payment_terms_days} days` : '',
	badge: activeTone(s.is_active)
});

export const materialRow = (m: MaterialRow): PurchaseRowVm => ({
	id: m.id,
	title: m.name,
	sub: `${qty(m.quantity_on_hand)} ${m.unit} in stock`,
	meta: m.hsn ? `HSN ${m.hsn}` : '',
	badge: !m.is_active
		? activeTone(false)
		: m.reorder_level > 0 && m.quantity_on_hand <= m.reorder_level
			? { label: 'Reorder', variant: 'warning' }
			: activeTone(true)
});

export const challanRow = (c: ChallanRow): PurchaseRowVm => ({
	id: c.id,
	title: join(c.number, c.job_worker_name),
	sub: `Sent ${formatDate(c.challan_date)}`,
	meta: formatDate(c.created_at),
	amount: formatMoney(c.value_paise),
	badge: challanTone(c.state)
});

// ── Documents ───────────────────────────────────────────────────────

/** What an order still waits for: ordered less received, per line, never below zero. */
export const orderLineOpen = (l: { ordered_qty: number; received_qty: number }): number =>
	Math.max(0, l.ordered_qty - l.received_qty);

/** Which steps an order offers (Go's state machine: draft -> placed -> part received -> received; closes short; cancels). */
export function orderSteps(state: OrderState): {
	edit: boolean;
	place: boolean;
	cancel: boolean;
	shortClose: boolean;
	receive: boolean;
} {
	return {
		edit: state === 'draft',
		place: state === 'draft',
		cancel: state === 'draft' || state === 'placed',
		// Go lets an order nothing has arrived against close short as well as one part received
		shortClose: state === 'placed' || state === 'part_received',
		receive: state === 'placed' || state === 'part_received'
	};
}

/** The order's value before GST: what is ordered (free units cost nothing) at each line's rate. Go's `total_paise` adds the GST. */
export const orderTaxable = (o: Pick<PurchaseOrderDto, 'lines'>): number =>
	o.lines.reduce((s, l) => s + l.ordered_qty * l.rate_paise, 0);

/** The printed order's columns: what is wanted, at what rate and GST, and the value before GST. */
export const ORDER_PRINT_COLUMNS: readonly TableColumn[] = [
	{ label: 'Item' },
	{ label: 'Qty', figure: true },
	{ label: 'Free', figure: true },
	{ label: 'Rate', figure: true },
	{ label: 'GST', figure: true },
	{ label: 'Amount', figure: true }
];

export const orderPrintRows = (o: Pick<PurchaseOrderDto, 'lines'>): TableCell[][] =>
	o.lines.map((l) => [
		l.description,
		l.ordered_qty,
		l.free_qty,
		formatMoney(l.rate_paise),
		formatBps(l.gst_rate_bps),
		formatMoney(l.ordered_qty * l.rate_paise)
	]);

/** Go's total includes the GST, so the GST is what the total has over the taxable value. */
export const orderPrintFooter = (
	o: Pick<PurchaseOrderDto, 'lines' | 'total_paise'>
): TableFooterRow[] => {
	const taxable = orderTaxable(o);
	return [
		{ label: 'Value before GST', value: formatMoney(taxable) },
		{ label: 'GST', value: formatMoney(o.total_paise - taxable) },
		{ label: 'Order value', value: formatMoney(o.total_paise), strong: true }
	];
};

const lineAmount = (qtyValue: number, ratePaise: number): number => qtyValue * ratePaise;

export const sumLines = (lines: ReadonlyArray<{ qty: number; rate_rupees: number }>): number =>
	lines.reduce((s, l) => s + lineAmount(l.qty, rupeesToPaise(l.rate_rupees)), 0);

/** Days a bill is overdue by its due date, for the detail (negative = days left). */
export function dueNote(dueOn: string, outstanding: number, today: Date = new Date()): string {
	if (outstanding <= 0) return 'Paid';
	const due = new Date(`${dueOn}T00:00:00`);
	const days = Math.round((today.getTime() - due.getTime()) / 86_400_000);
	if (days > 0) return `${days} ${days === 1 ? 'day' : 'days'} late`;
	if (days === 0) return 'Due today';
	return `Due in ${-days} ${-days === 1 ? 'day' : 'days'}`;
}

// ── Forms: starting values ──────────────────────────────────────────

export const todayIso = (now: Date = new Date()): string => {
	const p = (n: number) => String(n).padStart(2, '0');
	return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
};

export const supplierFormInitial = (s?: Supplier): SupplierForm => ({
	name: s?.name ?? '',
	kind: s?.kind ?? 'manufacturer',
	gstin: s?.gstin ?? '',
	pan: s?.pan ?? '',
	state_code: s?.state_code ?? '',
	address: s?.address ?? '',
	phone: s?.phone ?? '',
	email: s?.email ?? '',
	payment_terms_days: s?.payment_terms_days ?? 30,
	msme_udyam: s?.msme_udyam ?? '',
	msme_category: s?.msme_category ?? '',
	drug_licence: s?.drug_licence ?? '',
	mfg_licence: s?.mfg_licence ?? ''
});

export const materialFormInitial = (m?: Material): MaterialForm => ({
	name: m?.name ?? '',
	unit: m?.unit ?? 'pcs',
	hsn: m?.hsn ?? '',
	gst_rate_percent: bpsToPercent(m?.gst_rate_bps ?? 1800),
	reorder_level: m?.reorder_level ?? 0
});

/** A purchase order's lines back into the editor (editing a draft). */
export const orderLinesToForm = (o: PurchaseOrderDto): OrderLineForm[] =>
	o.lines.map((l) => ({
		kind: l.kind,
		item_id: l.item_id,
		label: l.description,
		ordered_qty: l.ordered_qty,
		free_qty: l.free_qty,
		rate_rupees: paiseToRupees(l.rate_paise)
	}));

/** The lines of a goods receipt against an order: what it still waits for, at the order's rate. */
export const receiptLinesFromOrder = (o: PurchaseOrderDto): ReceiptLineForm[] =>
	o.lines
		.filter((l) => orderLineOpen(l) > 0)
		.map((l) => ({
			kind: l.kind,
			item_id: l.item_id,
			label: l.description,
			po_line_no: l.line_no,
			batch_number: '',
			mfg_date: undefined,
			expiry_month: '',
			mrp_rupees: undefined,
			rate_rupees: paiseToRupees(l.rate_paise),
			received_qty: orderLineOpen(l),
			free_qty: 0,
			rejected_qty: 0
		}));

/** The lines of a bill from the receipts it covers: what was received and is not yet billed, at the receipt's rate. */
export function billLinesFromReceipt(g: GoodsReceipt): BillLineForm[] {
	return g.lines
		.filter((l) => l.received_qty - l.billed_qty > 0)
		.map((l) => ({
			grn_id: g.id,
			grn_line_no: l.line_no,
			label: `${g.number} · ${l.description}${l.batch_number ? ` · batch ${l.batch_number}` : ''}`,
			qty: l.received_qty - l.billed_qty,
			rate_rupees: paiseToRupees(l.rate_paise)
		}));
}

export const paymentFormInitial = (supplierId = ''): PaymentForm => ({
	supplier_id: supplierId,
	amount_rupees: 0,
	method: 'neft',
	reference: '',
	paid_on: todayIso(),
	allocations: []
});

// ── Forms: what a person typed to Go's bodies ───────────────────────

const blank = (v: string | undefined): string | undefined => (v && v.trim() !== '' ? v : undefined);

export const toSupplierBody = (f: SupplierForm): SupplierBody => ({ ...f });

export const toMaterialBody = (f: MaterialForm): MaterialBody => ({
	name: f.name,
	unit: f.unit,
	hsn: f.hsn,
	gst_rate_bps: percentToBps(f.gst_rate_percent),
	reorder_level: f.reorder_level
});

export const toAdjustBody = (f: Form<typeof adjustmentFormSchema>) => ({
	delta: f.delta,
	reason: blank(f.reason)
});

export const toOrderBody = (f: Form<typeof orderFormSchema>): OrderBody => ({
	supplier_id: f.supplier_id,
	expected_on: blank(f.expected_on),
	notes: blank(f.notes),
	lines: f.lines.map((l) => ({
		kind: l.kind,
		item_id: l.item_id,
		ordered_qty: l.ordered_qty,
		free_qty: l.free_qty,
		rate_paise: rupeesToPaise(l.rate_rupees)
	}))
});

export const toReceiptBody = (f: Form<typeof receiptFormSchema>): ReceiptBody => ({
	supplier_id: f.supplier_id,
	purchase_order_id: blank(f.purchase_order_id),
	supplier_ref: f.supplier_ref,
	received_on: f.received_on,
	notes: blank(f.notes),
	lines: f.lines.map((l) => ({
		kind: l.kind,
		item_id: l.item_id,
		po_line_no: l.po_line_no > 0 ? l.po_line_no : undefined,
		batch_number: blank(l.batch_number),
		mfg_date: blank(l.mfg_date),
		expiry_date: expiryMonthEnd(l.expiry_month),
		mrp_paise: l.mrp_rupees ? rupeesToPaise(l.mrp_rupees) : undefined,
		rate_paise: rupeesToPaise(l.rate_rupees),
		received_qty: l.received_qty,
		free_qty: l.free_qty,
		rejected_qty: l.rejected_qty
	}))
});

export const toBillBody = (f: Form<typeof billFormSchema>): BillBody => ({
	supplier_id: f.supplier_id,
	invoice_no: f.invoice_no,
	bill_date: f.bill_date,
	itc_eligible: f.itc_eligible,
	invoice_total_paise: rupeesToPaise(f.invoice_total_rupees),
	lines: f.lines.map((l) => ({
		grn_id: l.grn_id,
		grn_line_no: l.grn_line_no,
		qty: l.qty,
		rate_paise: rupeesToPaise(l.rate_rupees)
	}))
});

export const toPaymentBody = (f: PaymentForm): PaymentBody => ({
	supplier_id: f.supplier_id,
	amount_paise: rupeesToPaise(f.amount_rupees),
	method: f.method,
	reference: blank(f.reference),
	paid_on: f.paid_on,
	allocations: f.allocations
		.filter((a) => a.amount_rupees > 0)
		.map((a) => ({ bill_id: a.bill_id, amount_paise: rupeesToPaise(a.amount_rupees) }))
});

export const toDebitNoteBody = (f: Form<typeof debitNoteFormSchema>): DebitNoteBody => ({
	supplier_id: f.supplier_id,
	bill_id: blank(f.bill_id),
	reason: f.reason,
	// a stock line names its product and batch; a short or rate-difference line has none and says what it is for. Both
	// carry the GST rate and the HSN as the data in hand has them (the catalogue's for a medicine, the bill's for the rest)
	lines: f.lines.map((l) => ({
		product_id: blank(l.product_id),
		batch_id: blank(l.batch_id),
		description: blank(l.description),
		hsn: blank(l.hsn),
		gst_rate_bps: l.gst_rate_percent === undefined ? undefined : percentToBps(l.gst_rate_percent),
		qty: l.qty,
		rate_paise: rupeesToPaise(l.rate_rupees)
	}))
});

export const toChallanBody = (f: Form<typeof challanFormSchema>): ChallanBody => ({
	job_worker_id: f.job_worker_id,
	challan_date: f.challan_date,
	purpose: blank(f.purpose),
	lines: f.lines.map((l) => ({
		material_id: l.material_id,
		qty_sent: l.qty_sent,
		value_paise: rupeesToPaise(l.value_rupees)
	}))
});

export const toChallanReceiptBody = (
	f: Form<typeof challanReceiptFormSchema>
): ChallanReceiptBody => ({
	received_on: f.received_on,
	challan_ref: blank(f.challan_ref),
	fg_description: blank(f.fg_description),
	fg_qty: f.fg_qty,
	lines: f.lines.map((l) => ({
		line_no: l.line_no,
		qty_returned: l.qty_returned,
		qty_consumed: l.qty_consumed
	}))
});

/** The lines of a challan receipt: one per sent line, with what is still out as the starting return. */
export const challanReceiptLines = (c: Challan) =>
	c.lines
		.filter((l) => l.balance > 0)
		.map((l) => ({
			line_no: l.line_no,
			label: l.description,
			qty_returned: l.balance,
			qty_consumed: 0
		}));

/** The goods a job worker still holds: what a challan's lines say is out. */
export const challanOutstanding = (c: Challan): number =>
	c.lines.reduce((s, l) => s + l.balance, 0);

/**
 * Settle the oldest bills first: the amount goes to the bills in due-date order, each up to what it still owes. What is
 * left over (more paid than owing) is not allocated; Go keeps it on account for the supplier. Paise in, paise out.
 */
export function allocateOldestFirst(
	amountPaise: number,
	bills: ReadonlyArray<{ id: string; due_on: string; outstanding_paise: number }>
): Map<string, number> {
	const out = new Map<string, number>();
	let left = Math.max(0, Math.round(amountPaise));
	for (const b of [...bills].sort((a, c) => a.due_on.localeCompare(c.due_on))) {
		const take = Math.min(left, b.outstanding_paise);
		out.set(b.id, take);
		left -= take;
	}
	return out;
}

/** The rate-difference note: a bill's lines whose rate differs from the order's (Go holds a difference either way). */
export const varianceNote = (review: string): string | null =>
	review === 'needs_review'
		? 'A rate on this bill differs from the purchase order. Check it, then accept the difference to release it for payment.'
		: null;

/**
 * The payables tiles as bands that do not overlap. Go's `due_soon` (due within a week) is counted inside `not_due`, so the
 * "due later" tile is what is left of `not_due` once those are taken out.
 */
export function ageingBands(a: Ageing): Array<{
	key: string;
	label: string;
	count: number;
	amount_paise: number;
	accent: 'neutral' | 'warning' | 'danger';
}> {
	const band = (
		key: string,
		label: string,
		b: { count: number; amount_paise: number },
		accent: 'neutral' | 'warning' | 'danger'
	) => ({ key, label, count: b.count, amount_paise: b.amount_paise, accent });
	return [
		band(
			'not_due',
			'Due later',
			{
				count: a.not_due.count - a.due_soon.count,
				amount_paise: a.not_due.amount_paise - a.due_soon.amount_paise
			},
			'neutral'
		),
		band('due_soon', 'Due within a week', a.due_soon, 'warning'),
		band('days_1_15', '1 to 15 days late', a.days_1_15, 'danger'),
		band('days_16_30', '16 to 30 days late', a.days_16_30, 'danger'),
		band('days_31_60', '31 to 60 days late', a.days_31_60, 'danger'),
		band('over_60', 'Over 60 days late', a.over_60, 'danger')
	];
}

/** The label a lines table shows for a bill line's tax. */
export const taxText = (cgst: number, sgst: number, igst: number): string =>
	igst > 0 ? `IGST ${formatMoney(igst)}` : `CGST ${formatMoney(cgst)} · SGST ${formatMoney(sgst)}`;
