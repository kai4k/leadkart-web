/**
 * Pure view-model helpers for the orders and quotations screens: DTO in, render-ready shape out. No fetch, no DOM,
 * no stores. Money is integer paise everywhere except the form fields, which a person types in rupees.
 */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { businessInstant } from '#lib/utils/business-time.ts';
import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
import {
	orderStateSchema,
	quotationStateSchema,
	type LineItem,
	type ListOrdersParams,
	type ListQuotationsParams,
	type OrderDto,
	type OrderState,
	type PackOrderForm,
	type Payment,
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
 * A quote's totals as the editor previews them: GST per line on the taxable value, rounded half up to the paisa.
 * Go's figures on the saved quote are the truth; this is only what the person sees while typing.
 */
export function lineTotals(
	lines: ReadonlyArray<Pick<LineItem, 'quantity' | 'unit_sale_paise' | 'gst_rate_bps'>>
): Totals {
	let subtotal = 0;
	let tax = 0;
	for (const l of lines) {
		const taxable = l.quantity * l.unit_sale_paise;
		subtotal += taxable;
		tax += Math.round((taxable * l.gst_rate_bps) / 10_000);
	}
	return { subtotal_paise: subtotal, tax_paise: tax, grand_total_paise: subtotal + tax };
}

/** A line as the editor holds it (rupees) to the line Go takes (paise). */
export function lineFormToItem(l: QuotationLineForm): LineItem {
	return {
		product_id: l.product_id,
		sku: l.sku,
		description: l.description || undefined,
		quantity: l.quantity,
		unit_mrp_paise: l.unit_mrp_rupees === undefined ? undefined : rupeesToPaise(l.unit_mrp_rupees),
		unit_sale_paise: rupeesToPaise(l.unit_sale_rupees),
		gst_rate_bps: l.gst_rate_bps
	};
}

/** A saved line back into the editor (a revision starts from the quote as it stands). */
export function itemToLineForm(i: LineItem): QuotationLineForm {
	return {
		product_id: i.product_id,
		sku: i.sku,
		description: i.description,
		quantity: i.quantity,
		unit_sale_rupees: paiseToRupees(i.unit_sale_paise),
		unit_mrp_rupees: i.unit_mrp_paise === undefined ? undefined : paiseToRupees(i.unit_mrp_paise),
		gst_rate_bps: i.gst_rate_bps
	};
}

/** What has been received on an order: token and balance in, refunds out. */
export function paidTotal(payments: ReadonlyArray<Pick<Payment, 'kind' | 'amount_paise'>>): number {
	return payments.reduce(
		(sum, p) => sum + (p.kind === 'refund' ? -p.amount_paise : p.amount_paise),
		0
	);
}

/** What the customer still owes: the grand total less what was received, never below nothing. */
export function balanceDue(
	order: Pick<OrderDto, 'grand_total_paise'>,
	payments: ReadonlyArray<Pick<Payment, 'kind' | 'amount_paise'>>
): number {
	return Math.max(0, order.grand_total_paise - paidTotal(payments));
}

// ── Order state ─────────────────────────────────────────────────────

export const ORDER_STATE_LABEL: Record<OrderState, string> = {
	quotation_draft: 'Quote draft',
	quotation_approved: 'Quote approved',
	token_paid: 'Token paid',
	confirmed: 'Confirmed',
	packed: 'Packed',
	invoiced: 'Invoiced',
	dispatched: 'Dispatched',
	delivered: 'Delivered',
	complete: 'Complete',
	cancelled: 'Cancelled'
};

/** The label of an order state Go named, for a reader that only has the wire string (Home): an unknown state shows as sent. */
export const orderStateLabel = (state: string): string =>
	Object.hasOwn(ORDER_STATE_LABEL, state) ? ORDER_STATE_LABEL[state as OrderState] : state;

const ORDER_STATE_VARIANT: Record<OrderState, BadgeVariant> = {
	quotation_draft: 'neutral',
	quotation_approved: 'info',
	token_paid: 'info',
	confirmed: 'brand',
	packed: 'brand',
	invoiced: 'warning',
	dispatched: 'warning',
	delivered: 'success',
	complete: 'success',
	cancelled: 'danger'
};
export const orderStateVariant = (s: OrderState): BadgeVariant => ORDER_STATE_VARIANT[s];

/** Go's journey after approval, in order. */
const JOURNEY: ReadonlyArray<OrderState> = [
	'quotation_approved',
	'token_paid',
	'confirmed',
	'packed',
	'invoiced',
	'dispatched',
	'delivered',
	'complete'
];

export interface Stone {
	key: OrderState;
	label: string;
	state: 'pending' | 'current' | 'complete' | 'error';
}

/** The stones of the order stepper. A cancelled order shows its journey pending and a Cancelled stone in error. */
export function orderStones(state: OrderState): Stone[] {
	if (state === 'cancelled' || state === 'quotation_draft') {
		return [
			...JOURNEY.map((key) => ({ key, label: ORDER_STATE_LABEL[key], state: 'pending' as const })),
			...(state === 'cancelled'
				? [
						{
							key: 'cancelled' as const,
							label: ORDER_STATE_LABEL.cancelled,
							state: 'error' as const
						}
					]
				: [])
		];
	}
	const at = JOURNEY.indexOf(state);
	return JOURNEY.map((key, i) => ({
		key,
		label: ORDER_STATE_LABEL[key],
		state: state === 'complete' || i < at ? 'complete' : i === at ? 'current' : 'pending'
	}));
}

export type OrderActionKey = 'token' | 'confirm' | 'pack' | 'invoice' | 'complete';

const NEXT: Partial<Record<OrderState, { key: OrderActionKey; label: string }>> = {
	quotation_approved: { key: 'token', label: 'Record token payment' },
	token_paid: { key: 'confirm', label: 'Confirm order' },
	confirmed: { key: 'pack', label: 'Pack order' },
	packed: { key: 'invoice', label: 'Generate invoice' },
	delivered: { key: 'complete', label: 'Complete order' }
};

/**
 * The ONE primary action of an order in this state. Dispatch and delivery belong to the Dispatch app (a consignment
 * note moves an invoiced order on), so an invoiced or dispatched order has none here. Go still decides: a state the
 * screen shows stale is a 409 the caller reads.
 */
export const nextOrderAction = (state: OrderState) => NEXT[state] ?? null;

export interface OrderActions {
	cancel: boolean;
	/** the balance can be received (after delivery) */
	balance: boolean;
	creditNote: boolean;
}

const INVOICED_ON: ReadonlyArray<OrderState> = ['invoiced', 'dispatched', 'delivered', 'complete'];

/** The secondary actions: cancel until the order is finished, the balance once delivered, credit notes once invoiced. */
export function orderActions(state: OrderState): OrderActions {
	return {
		cancel: state !== 'complete' && state !== 'cancelled',
		balance: state === 'delivered',
		creditNote: INVOICED_ON.includes(state)
	};
}

/**
 * Where a consignment note opens: the Dispatch app, which owns it. The order only knows its id.
 * TODO(integration): follow the Dispatch route the dispatch lane ships (`/dispatch/{id}` assumed).
 */
export const consignmentNoteHref = (id: string): string => `/dispatch/${id}`;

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

/** What a list filter bar holds (strings from the URL) and the customer a link narrowed it to. */
export interface RecordFilterValues {
	status?: string;
	placed_from?: string;
	placed_to?: string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The Go query of the orders list. A value that is no state, or no day, is read as absent (a hand-edited link). */
export function orderListParams(
	f: RecordFilterValues,
	customerLeadId?: string,
	customer?: string
): ListOrdersParams {
	return clean({
		status: orderStateSchema.safeParse(f.status).data,
		customer_lead_id: customerLeadId,
		customer,
		placed_from: f.placed_from && DAY.test(f.placed_from) ? f.placed_from : undefined,
		placed_to: f.placed_to && DAY.test(f.placed_to) ? f.placed_to : undefined
	});
}

export function quotationListParams(
	f: RecordFilterValues,
	customerLeadId?: string,
	customer?: string
): ListQuotationsParams {
	return clean({
		status: quotationStateSchema.safeParse(f.status).data,
		customer_lead_id: customerLeadId,
		customer,
		placed_from: f.placed_from && DAY.test(f.placed_from) ? f.placed_from : undefined,
		placed_to: f.placed_to && DAY.test(f.placed_to) ? f.placed_to : undefined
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
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function orderRow(o: OrderDto): RecordRowVm {
	return {
		id: o.id,
		title: o.customer_name,
		sub: o.number_display,
		stateLabel: ORDER_STATE_LABEL[o.state],
		stateVariant: ORDER_STATE_VARIANT[o.state],
		amount_paise: o.grand_total_paise,
		createdAt: o.created_at
	};
}

export function quotationRow(q: QuotationDto): RecordRowVm {
	return {
		id: q.id,
		title: q.customer_name,
		sub: `${q.number_display} · Revision ${q.revision_number} · ${plural(q.items.length, 'line')}`,
		stateLabel: QUOTATION_STATE_LABEL[q.state],
		stateVariant: QUOTATION_STATE_VARIANT[q.state],
		amount_paise: lineTotals(q.items).grand_total_paise,
		createdAt: q.created_at
	};
}
