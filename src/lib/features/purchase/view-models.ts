/**
 * Pure transforms for the Purchase screens: no async, no DOM. Labels and badges for each document's state, one list
 * row per document, the forms' starting values, and the mapping from what a person types (rupees, calendar dates) to
 * Go's bodies (paise, ISO dates). Go decides every rule (GST split, three-way match, MSMED due date, cash limit); the
 * web only decides what to OFFER and what to call things.
 */
import { toApplications } from '#lib/utils/bill-application-lines.ts';
import type { FieldWords } from '#lib/components/feedback/missing-field-words.ts';
import { missingOptions } from '#lib/components/feedback/missing-options.ts';
import { OPENING_WORDS } from '#lib/components/feedback/opening-words.ts';
import { SUPPLIER_WORDS } from '#lib/components/feedback/supplier-words.ts';
import type { FilterBarField } from '#lib/components/data/FilterBar.svelte';
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import type { DescriptionItem } from '#lib/components/ui/index.ts';
import type { NavRouteKey } from '#lib/config/nav.ts';
import type {} from '#lib/components/data/LinesTable.svelte';
import { telLink, type RowContact } from '#lib/utils/contact-links.ts';
import { formatDate, formatMoney } from '#lib/utils/format.ts';
import { expiryMonthEnd } from '#lib/utils/expiry-month.ts';
import { slabFromText } from '#lib/utils/gst-slabs.ts';
import { serverSearchText } from '#lib/utils/search-text.ts';
import { bpsToPercent, paiseToRupees, percentToBps, rupeesToPaise } from '#lib/utils/money.ts';
import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import {
	returnTakesStock,
	SUPPLIER_KINDS,
	type PurchaseBillDto,
	type Ageing,
	type BillBody,
	type BillPreview,
	type BillPreviewBody,
	type BillChargeForm,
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
	type DebitNote,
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
	type receiptFormSchema,
	type OpeningPayable,
	type ReorderSuggestion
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
	| 'reorder'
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
		id: 'reorder',
		navKey: 'purchaseReorder',
		label: 'Reorder',
		noun: 'items to reorder',
		record: 'Reorder suggestion',
		empty: {
			title: 'Nothing to reorder',
			description:
				'Medicines and packing material under their reorder level, and not on order, appear here.'
		},
		pick: {
			title: 'Pick an item',
			description: 'How much to buy, and who you bought it from last, open here.'
		}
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
	| { key: string; label: string; kind: 'supplier' }
	/** a day range, sent as `{key}_from` and `{key}_to` */
	| { key: string; label: string; kind: 'days' };

const ACTIVE_OPTIONS = [
	{ value: 'active', label: 'Active' },
	{ value: 'inactive', label: 'Inactive' }
] as const;
const supplierFilter: FilterDef = { key: 'supplier_id', label: 'Supplier', kind: 'supplier' };
/** Go's `missing` filter of a list: the rows that miss one of these fields ("Complete your data" opens it). */
const missingFilter = (words: Readonly<Record<string, FieldWords>>): FilterDef => ({
	key: 'missing',
	label: 'Missing',
	kind: 'options',
	options: missingOptions(words)
});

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
		supplierFilter,
		{ key: 'date', label: 'Raised', kind: 'days' }
	],
	receipts: [
		{ key: 'to_bill', label: 'Waiting to be billed', kind: 'flag' },
		{
			key: 'status',
			label: 'Status',
			kind: 'options',
			options: [
				{ value: 'pending', label: 'Pending' },
				{ value: 'received', label: 'Received' },
				{ value: 'failed', label: 'Failed' },
				{ value: 'cancelling', label: 'Cancelling' },
				{ value: 'cancelled', label: 'Cancelled' }
			]
		},
		supplierFilter,
		{ key: 'date', label: 'Received', kind: 'days' }
	],
	bills: [
		{
			key: 'status',
			label: 'Status',
			kind: 'options',
			options: [
				{ value: 'live', label: 'Not cancelled' },
				{ value: 'cancelled', label: 'Cancelled' }
			]
		},
		supplierFilter,
		{ key: 'bill', label: 'Bill date', kind: 'days' }
	],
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
		supplierFilter,
		// the opening bills an import landed without their number (lane OA)
		missingFilter(OPENING_WORDS)
	],
	payments: [supplierFilter],
	returns: [supplierFilter],
	suppliers: [
		{ key: 'active', label: 'Status', kind: 'options', options: ACTIVE_OPTIONS },
		{ key: 'kind', label: 'Kind', kind: 'options', options: SUPPLIER_KINDS },
		// the gaps Go's `missing` filter takes: a supplier missing its state or the licence its kind needs
		missingFilter(SUPPLIER_WORDS)
	],
	materials: [{ key: 'active', label: 'Status', kind: 'options', options: ACTIVE_OPTIONS }],
	reorder: [],
	'job-work': [
		{ key: 'open', label: 'Still out with the worker', kind: 'flag' },
		{ key: 'job_worker_id', label: 'Job worker', kind: 'supplier' },
		{
			key: 'return_due',
			label: 'Return due',
			kind: 'options',
			options: [
				{ value: 'soon', label: 'Within 30 days' },
				{ value: 'overdue', label: 'Overdue' }
			]
		}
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
		if (d.kind === 'days')
			return { key: d.key, label: d.label, type: 'date-range', presets: DAY_PRESETS };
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

/**
 * The lists Go searches by text (`q`): a document number of the list's kind (`PO-0012`, `12`), the supplier's
 * invoice number on bills and goods received, or the start of the supplier's name. What is typed is the page's, never the URL's (a name is not an address); the other lists (payables,
 * packing material, reorder) have no search.
 */
export const SECTION_SEARCH: Readonly<Partial<Record<PurchaseSection, { label: string }>>> = {
	orders: { label: 'Search by order number or supplier' },
	receipts: { label: 'Search by receipt number, supplier invoice or supplier' },
	bills: { label: 'Search by bill number, supplier invoice or supplier' },
	returns: { label: 'Search by return number or supplier' },
	payments: { label: 'Search by payment number, reference or supplier' },
	suppliers: { label: 'Search by supplier name' },
	'job-work': { label: 'Search by challan number or job worker' }
};

/** What a section's list asks Go beyond its filters: `q`, once the typed text is long enough for Go to take. */
export const searchToQuery = (
	section: PurchaseSection,
	typed: string
): Record<string, string | undefined> =>
	SECTION_SEARCH[section] ? { q: serverSearchText(typed) } : {};

/** The keys of a section's filters that name a supplier (the URL may hold any id; Go answers for it). */
export const supplierFilterKeys = (section: PurchaseSection): string[] =>
	SECTION_FILTERS[section].filter((d) => d.kind === 'supplier').map((d) => d.key);

/** The URL keys a section's filters write, each with its chip's label: a day range writes two. */
export const filterUrlKeys = (section: PurchaseSection): { key: string; label: string }[] =>
	SECTION_FILTERS[section].flatMap((d) =>
		d.kind === 'days'
			? [
					{ key: `${d.key}_from`, label: `${d.label} from` },
					{ key: `${d.key}_to`, label: `${d.label} to` }
				]
			: [{ key: d.key, label: d.label }]
	);

/** The filters of a section, as the query Go takes (a flag is `true`, an absent one is not sent). */
export const filtersToQuery = (
	section: PurchaseSection,
	f: Record<string, string | undefined>
): Record<string, string | undefined> =>
	Object.fromEntries(filterUrlKeys(section).map(({ key }) => [key, f[key] || undefined]));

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
	billed: { label: 'Billed', variant: 'success' },
	// a delivery of rejected units only: nothing came in, so there is nothing for a bill to take
	nothing_to_bill: { label: 'Nothing to bill', variant: 'neutral' }
};
/** A receipt a bill can still be entered against: some of it is not yet billed. */
export const canBillReceipt = (billing: string): boolean =>
	billing === 'unbilled' || billing === 'part_billed';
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

/** A bill's pill: cancelled outranks a held rate, which outranks what is owing. A cancelled bill owes nothing. */
export const billTone = (b: {
	status: 'live' | 'cancelled';
	review: string;
	outstanding_paise: number;
}): Tone => {
	if (b.status === 'cancelled') return { label: 'Cancelled', variant: 'neutral' };
	return b.review === 'needs_review' ? reviewTone(b.review) : owingTone(b);
};

// ── What the company owed a supplier before LeadKart (lane OA) ──────

const OPENING_PAYABLE_KIND: Readonly<Record<OpeningPayable['kind'], string>> = {
	bill: 'Open bill from the old books',
	difference: 'Ledger difference from the old books',
	// a payment the old books never set against a bill: money the supplier holds, a credit, never due
	on_account: 'On-account payment'
};

/** An on-account payment is a credit (never a bill, never due); the rest are owed like a bill. */
export const openingPayableTone = (
	p: Pick<OpeningPayable, 'kind' | 'outstanding_paise' | 'cancelled_at'>
): Tone => {
	if (p.cancelled_at) return { label: 'Cancelled', variant: 'neutral' };
	return p.kind === 'on_account' ? { label: 'On account', variant: 'neutral' } : owingTone(p);
};

/**
 * The facts of an opening payable. A field the import left out (the bill amount) stays with no value, drawn as
 * missing; a negative opening is a credit the company holds with the supplier. An on-account payment has no bill
 * amount, no terms and no due date: they are not shown.
 */
export function openingPayableFacts(
	p: OpeningPayable,
	today: Date = new Date()
): DescriptionItem[] {
	const bill = p.kind !== 'on_account';
	return [
		{ label: 'What it is', value: OPENING_PAYABLE_KIND[p.kind] },
		// a cancelled entry is never due (nor "Paid")
		...(bill && !p.cancelled_at
			? [
					{
						label: 'Due on',
						value: `${formatDate(p.due_on)} · ${dueNote(p.due_on, p.outstanding_paise, today)}`
					}
				]
			: []),
		{
			label: 'Still owing',
			value: p.outstanding_paise > 0 ? formatMoney(p.outstanding_paise) : 'Nothing'
		},
		{
			label: 'Opening',
			value:
				p.open_paise < 0 ? `Credit of ${formatMoney(-p.open_paise)}` : formatMoney(p.open_paise)
		},
		...(bill
			? [
					{
						label: 'Bill amount',
						value: p.bill_amount_paise === null ? null : formatMoney(p.bill_amount_paise)
					},
					{ label: 'Terms', value: `${p.terms_days} days` }
				]
			: []),
		...(p.cancelled_at
			? []
			: [{ label: 'Paid', value: p.paid_paise ? formatMoney(p.paid_paise) : null }])
	];
}

// ── The purchase saga (X4E-5) ───────────────────────────────────────
// A goods receipt and a debit note are saved Pending and settle when Inventory answers; a failed one is final.

const PENDING: Tone = { label: 'Pending', variant: 'info' };
const FAILED: Tone = { label: 'Failed', variant: 'danger' };
type ReceiptStatus = GoodsReceipt['status'];
interface NoteTax {
	gst_rate_bps: number;
	taxable_paise: number;
	cgst_paise: number;
	sgst_paise: number;
	igst_paise: number;
}

/**
 * The credit note form's tax by rate: what is already recorded, else the return's own lines. The supplier's figures
 * are what the input credit is reversed on, so the person overwrites them with what the credit note prints.
 */
export function creditNoteTaxRows(note: Pick<DebitNote, 'lines' | 'supplier_credit_tax'>) {
	const recorded: readonly NoteTax[] = note.supplier_credit_tax?.length
		? note.supplier_credit_tax
		: note.lines;
	return [...Map.groupBy(recorded, (r) => r.gst_rate_bps)].map(([gst_rate_bps, rows]) => {
		const total = (key: 'taxable_paise' | 'cgst_paise' | 'sgst_paise' | 'igst_paise') =>
			paiseToRupees(rows.reduce((sum, r) => sum + r[key], 0));
		return {
			gst_rate_bps,
			taxable_rupees: total('taxable_paise'),
			cgst_rupees: total('cgst_paise'),
			sgst_rupees: total('sgst_paise'),
			igst_rupees: total('igst_paise')
		};
	});
}

type DebitNoteStatus = DebitNote['status'];
const RECEIPT_STATUS: Readonly<Record<ReceiptStatus, Tone>> = {
	pending: PENDING,
	received: { label: 'Received', variant: 'success' },
	failed: FAILED,
	cancelling: { label: 'Cancelling', variant: 'info' },
	cancelled: { label: 'Cancelled', variant: 'neutral' }
};
const DEBIT_NOTE_STATUS: Readonly<Record<DebitNoteStatus, Tone>> = {
	pending: PENDING,
	issued: { label: 'Issued', variant: 'success' },
	failed: FAILED,
	cancelled: { label: 'Cancelled', variant: 'neutral' }
};
/** A goods receipt's saga state: Pending until Stock takes the goods in, then Received or Failed. */
export const receiptStatus = (status: string): Tone =>
	RECEIPT_STATUS[status as ReceiptStatus] ?? { label: status, variant: 'neutral' };
/** A debit note's saga state: Pending until Stock sends the goods back, then Issued or Failed. */
export const debitNoteStatus = (status: string): Tone =>
	DEBIT_NOTE_STATUS[status as DebitNoteStatus] ?? { label: status, variant: 'neutral' };
/** Whether the supplier has credited an issued return: the list row and the detail say it the same way. */
export const creditTone = (n: { supplier_credit_ref: string }): Tone =>
	n.supplier_credit_ref
		? { label: 'Credited', variant: 'success' }
		: { label: 'Awaiting credit', variant: 'warning' };

/**
 * A pending document Go says has waited five minutes or more (`stalled`, derived on read) is sent to Inventory again by
 * Try again; Inventory answers a request it already decided from its ledger, so the stock moves once.
 */
export const canRetrySettling = (doc: { status: string; stalled: boolean }): boolean =>
	doc.status === 'pending' && doc.stalled;

/** The printed fields Inventory names when it refuses a batch (`field`), as the goods-in form words them. */
const BATCH_FIELD_LABEL: Readonly<Record<string, string>> = {
	batch_number: 'Batch number',
	mfg_date: 'Manufacture date',
	expiry_date: 'Expiry',
	mrp_paise: 'MRP',
	manufacturer_name: 'Maker',
	manufacturing_licence_number: 'Maker’s licence'
};
const FIELD_PROBLEM: Readonly<Record<string, string>> = {
	required: 'is required',
	too_long: 'is too long',
	invalid_characters: 'has characters that are not allowed'
};

export type ReceiptFailureCode = NonNullable<GoodsReceipt['failure']>['code'];
export type DebitNoteFailureCode = NonNullable<DebitNote['failure']>['code'];

/**
 * Why Inventory refused a goods receipt (`failure`, present only on a failed receipt): the code (the screen words it
 * from the code table), the line, the printed field a maker or date refusal names and what is wrong with it, and when.
 * Null for any other receipt.
 */
export function receiptFailure(receipt: Pick<GoodsReceipt, 'failure'>): {
	code: ReceiptFailureCode;
	line?: number;
	field?: string;
	problem?: string;
	at: string;
} | null {
	const f = receipt.failure;
	if (!f) return null;
	return {
		code: f.code,
		line: f.line_no,
		field:
			f.field === undefined
				? undefined
				: (BATCH_FIELD_LABEL[f.field] ?? f.field.replaceAll('_', ' ')),
		problem:
			f.field === undefined ? undefined : (FIELD_PROBLEM[f.field_code ?? ''] ?? 'is not valid'),
		at: f.failed_at
	};
}

/**
 * Where a receipt's cancellation stands: whether it may be asked for (received, on no bill and no debit note), what is being taken
 * back while it runs, why the last one was refused (the receipt is then received again) and whether it is stalled.
 */
export function receiptCancelView(
	r: Pick<GoodsReceipt, 'status' | 'cancellation' | 'lines' | 'has_debit_note'>,
	copy: (code: string) => string | undefined
): {
	canCancel: boolean;
	moving: boolean;
	waiting: string;
	stalled: boolean;
	refusal: string | null;
} {
	const c = r.cancellation;
	const code = c?.failure_code;
	return {
		canCancel:
			r.status === 'received' && !r.has_debit_note && r.lines.every((l) => l.billed_qty === 0),
		moving: r.status === 'cancelling',
		waiting:
			c?.step === 'materials'
				? 'Taking the packing material back out.'
				: 'Taking the stock back out.',
		stalled: c?.stalled ?? false,
		refusal: !code
			? null
			: code === 'stock_moved'
				? `Not cancelled: ${c.failure_short_qty} of batch ${c.failure_batch_number} has already been used.`
				: `Not cancelled. ${copy(code) ?? 'Stock could not take this back.'}`
	};
}

/**
 * Why Stock did not send a return's goods back (`failure`, only on a failed note): the code, the batch it refused (the
 * note's line that carries it names the item) and when. Null otherwise.
 */
export function debitNoteFailure(note: Pick<DebitNote, 'failure'>): {
	code: DebitNoteFailureCode;
	batchId?: string;
	at: string;
} | null {
	const f = note.failure;
	return f ? { code: f.code, batchId: f.batch_id, at: f.failed_at } : null;
}

export const challanTone = (state: string): Tone =>
	state === 'cancelled'
		? { label: 'Cancelled', variant: 'neutral' }
		: state === 'closed'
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
/** A supplier's kind in words: the form's own labels, so the list, the detail and the form say the same. */
export const KIND_LABEL: Readonly<Record<string, string>> = Object.fromEntries(
	SUPPLIER_KINDS.map((k) => [k.value, k.label])
);
export const MOVEMENT_LABEL: Readonly<Record<string, string>> = {
	receipt: 'Goods in',
	job_work_out: 'Sent to job worker',
	job_work_in: 'Back from job worker',
	adjustment: 'Adjustment',
	job_work_out_undone: 'Job work cancelled',
	job_work_in_undone: 'Job-work receipt cancelled'
};
export const LEDGER_LABEL: Readonly<Record<string, string>> = {
	bill: 'Bill',
	payment: 'Payment',
	debit_note: 'Return',
	// a cancelled bill or payment stays in its period; its reversal is a row of its own
	bill_cancellation: 'Bill cancelled',
	payment_cancellation: 'Payment cancelled',
	debit_note_cancellation: 'Return cancelled',
	// the old books (lane OA): an open bill, and a payment never set against a bill (a debit: money on account)
	opening_bill: 'Opening bill',
	opening_on_account: 'On-account payment'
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
	/** a row of the old books (a payables opening, lane OA): it opens its own record, never the section's document */
	opening?: true;
	title: string;
	sub: string;
	meta: string;
	amount?: string;
	badge: Tone;
	/** a record taken back (a cancelled payment): drawn struck through, kept for the books */
	struck?: true;
	/** call and WhatsApp the supplier (a row with a number a phone can call) */
	contact?: RowContact;
	/** a reorder row's suggestion, for the bulk order */
	reorder?: ReorderSuggestion;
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
	// Pending and Failed say more than what is left to bill; a received receipt says that
	badge: r.status === 'received' ? billingTone(r.billing) : receiptStatus(r.status),
	...(r.status === 'cancelled' ? { struck: true as const } : {})
});

export const billRow = (b: BillRow): PurchaseRowVm => ({
	id: b.id,
	title: join(b.number, b.supplier_name),
	sub: join(`Invoice ${b.invoice_no}`, `due ${formatDate(b.due_on)}`),
	meta: formatDate(b.bill_date),
	amount: formatMoney(b.outstanding_paise),
	badge: billTone(b),
	...(b.status === 'cancelled' ? { struck: true as const } : {})
});

export const payableRow = (b: PayableRow): PurchaseRowVm => ({
	id: b.id,
	...(b.kind === 'opening_bill' && { opening: true as const }),
	title: join(b.number, b.supplier_name),
	sub: join(
		`Invoice ${b.invoice_no}`,
		`due ${formatDate(b.due_on)}`,
		// money the supplier holds for the company, to set against this bill (never taken off the figure shown)
		b.supplier_credit_paise > 0
			? `${formatMoney(b.supplier_credit_paise)} credit available`
			: undefined
	),
	meta: formatDate(b.bill_date),
	amount: formatMoney(b.outstanding_paise),
	badge: owingTone(b, b.days_past_due)
});

/** A supplier payment's pill: cancelled, what is still on account, or settled. */
export const paymentTone = (p: { cancelled_at: string | null; on_account_paise: number }): Tone =>
	p.cancelled_at
		? { label: 'Cancelled', variant: 'neutral' }
		: p.on_account_paise > 0
			? { label: `${formatMoney(p.on_account_paise)} on account`, variant: 'info' }
			: { label: 'Settled', variant: 'success' };

export const paymentRow = (p: PaymentRow): PurchaseRowVm => ({
	id: p.id,
	title: join(p.number, p.supplier_name),
	sub: join(paymentMethodLabel(p.method), p.reference || undefined),
	meta: formatDate(p.paid_on),
	amount: formatMoney(p.amount_paise),
	...(p.cancelled_at ? { struck: true as const } : {}),
	badge: paymentTone(p)
});

export const debitNoteRow = (n: DebitNoteRow): PurchaseRowVm => ({
	id: n.id,
	title: join(n.number, n.supplier_name),
	sub: RETURN_REASON_LABEL[n.reason] ?? n.reason,
	meta: formatDate(n.note_date),
	amount: formatMoney(n.amount_paise),
	badge: n.status === 'issued' ? creditTone(n) : debitNoteStatus(n.status)
});

export const supplierRow = (s: SupplierRow): PurchaseRowVm => ({
	id: s.id,
	title: s.name,
	sub: join(KIND_LABEL[s.kind] ?? s.kind, s.gstin, s.phone),
	meta: s.payment_terms_days ? `${s.payment_terms_days} days` : '',
	badge: activeTone(s.is_active),
	...(s.phone && telLink(s.phone) ? { contact: { phone: s.phone, name: s.name } } : {})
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

/** A reorder suggestion: what is short, how much to buy, and what it stands at. */
export const reorderRow = (r: ReorderSuggestion): PurchaseRowVm => ({
	id: r.item_id,
	reorder: r,
	title: r.name,
	sub: `${qty(r.on_hand)} on hand · level ${qty(r.reorder_level)}${r.on_order > 0 ? ` · ${qty(r.on_order)} on order` : ''}`,
	meta: r.kind === 'material' ? 'Packing material' : 'Medicine',
	badge: { label: `Buy ${qty(r.suggested_qty)}`, variant: 'warning' }
});

/**
 * The order line a suggestion starts: the item, the quantity that takes it back to its level and, when the last
 * purchase is known, its rate (the supplier's rate is typed otherwise: the catalogue knows only what is sold at).
 */
export const reorderLineForm = (r: ReorderSuggestion): OrderLineForm => ({
	kind: r.kind,
	item_id: r.item_id,
	label: r.name,
	ordered_qty: Math.max(1, r.suggested_qty),
	free_qty: 0,
	rate_rupees: r.last_rate_paise === undefined ? 0 : paiseToRupees(r.last_rate_paise)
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
	gst_rate_slab: String(m?.gst_rate_bps ?? 1800) as MaterialForm['gst_rate_slab'],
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
			rate_rupees: paiseToRupees(l.rate_paise),
			trade_discount_pct: 0,
			scheme_discount_rupees: 0,
			cash_discount_pct: 0
		}));
}

/** A held bill as its form holds it, to be entered again. */
export const billFormFromBill = (b: PurchaseBillDto): z.output<typeof billFormSchema> => ({
	supplier_id: b.supplier_id,
	invoice_no: b.invoice_no,
	bill_date: b.bill_date,
	itc_eligible: b.itc_eligible,
	invoice_total_rupees: paiseToRupees(b.total_paise),
	lines: b.lines.map((l) => ({
		grn_id: l.grn_id,
		grn_line_no: l.grn_line_no,
		label: l.description,
		qty: l.qty,
		rate_rupees: paiseToRupees(l.rate_paise),
		trade_discount_pct: bpsToPercent(l.trade_discount_bps),
		scheme_discount_rupees: paiseToRupees(l.scheme_discount_paise),
		cash_discount_pct: bpsToPercent(l.cash_discount_bps)
	})),
	charges: b.charges.map((c) => ({
		kind: c.kind,
		label: c.label,
		amount_rupees: paiseToRupees(c.amount_paise),
		gst_rate_slab: c.gst_rate_bps === null ? '' : String(c.gst_rate_bps)
	})),
	tcs_rupees: paiseToRupees(b.tcs_paise)
});

export const BILL_CHARGE_LABEL: Record<BillChargeForm['kind'], string> = {
	freight: 'Freight',
	packing: 'Packing',
	insurance: 'Insurance',
	other: 'Other charge'
};

/** The discount is already off the amount it stands beside, so it is said in that row's name, never as a row to add. */
const afterDiscount = (label: string, paise: number) =>
	paise ? `${label}, after ${formatMoney(paise)} discount` : label;

type BillAmountsDto = Pick<
	PurchaseBillDto,
	| 'taxable_paise'
	| 'discount_paise'
	| 'cgst_paise'
	| 'sgst_paise'
	| 'igst_paise'
	| 'charges_exempt_paise'
	| 'tcs_paise'
	| 'round_off_paise'
	| 'total_paise'
>;

/**
 * A bill's totals as Go worked them, saved or not yet: the rows above "Bill total" add up to it. Charges with GST are
 * inside the taxable value (the charges table lists them); charges without GST, TCS and round off show only when there
 * is one.
 */
export function billAmountRows(b: BillAmountsDto): DescriptionItem[] {
	const row = (label: string, paise: number) => ({ label, value: formatMoney(paise) });
	const some = (label: string, paise: number) => (paise ? [row(label, paise)] : []);
	return [
		row(afterDiscount('Taxable value', b.discount_paise), b.taxable_paise),
		...(b.igst_paise > 0
			? [row('IGST', b.igst_paise)]
			: [row('CGST', b.cgst_paise), row('SGST', b.sgst_paise)]),
		...some('Charges without GST', b.charges_exempt_paise),
		...some('TCS', b.tcs_paise),
		...some('Round off', b.round_off_paise ?? 0),
		row('Bill total', b.total_paise)
	];
}

/** A saved bill's totals, and what has been settled against it. */
export function billTotals(b: PurchaseBillDto): DescriptionItem[] {
	const row = (label: string, paise: number) => ({ label, value: formatMoney(paise) });
	return [
		...billAmountRows(b),
		row('Paid', b.paid_paise),
		row('Returned', b.debited_paise),
		row('Still owing', b.outstanding_paise)
	];
}

/** What Go works one line of the form out to, found by the receipt and its line number; nothing while it has no answer. */
export function previewLineText(
	lines: ReadonlyArray<BillPreview['lines'][number]>,
	row: Pick<BillLineForm, 'grn_id' | 'grn_line_no'>
): string | undefined {
	const l = lines.find((x) => x.grn_id === row.grn_id && x.grn_line_no === row.grn_line_no);
	if (!l) return undefined;
	const value = afterDiscount('Taxable value', l.discount_paise);
	const tax = taxText(l.cgst_paise, l.sgst_paise, l.igst_paise);
	return `${value} ${formatMoney(l.taxable_paise)} · ${tax}`;
}

export const newBillCharge = (): BillChargeForm => ({
	kind: 'freight',
	label: '',
	amount_rupees: 0,
	gst_rate_slab: ''
});

export const paymentFormInitial = (supplierId = ''): PaymentForm => ({
	supplier_id: supplierId,
	amount_rupees: 0,
	method: 'neft',
	reference: '',
	paid_on: todayIso(),
	applications: []
});

// ── Forms: what a person typed to Go's bodies ───────────────────────

const blank = (v: string | undefined): string | undefined => (v && v.trim() !== '' ? v : undefined);

/** The supplier's body; a state still open (an imported supplier's gap) is left out, so the PATCH leaves it as it is. */
export const toSupplierBody = ({ state_code, ...rest }: SupplierForm): SupplierBody =>
	state_code ? { ...rest, state_code } : rest;

export const toMaterialBody = (f: MaterialForm): MaterialBody => ({
	name: f.name,
	unit: f.unit,
	hsn: f.hsn,
	gst_rate_bps: slabFromText(f.gst_rate_slab),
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
		rejected_qty: l.rejected_qty,
		manufacturer_name: blank(l.manufacturer_name),
		manufacturing_licence_number: blank(l.manufacturing_licence_number)
	}))
});

/** An optional figure of Go's body: left out when nothing was typed. */
const given = <K extends string>(key: K, value: number) =>
	(value > 0 ? { [key]: value } : {}) as Partial<Record<K, number>>;

/** One line's figures; an untyped discount is left out. */
const billLineFigures = (l: BillLineForm) => ({
	grn_id: l.grn_id,
	grn_line_no: l.grn_line_no,
	rate_paise: rupeesToPaise(l.rate_rupees),
	...given('trade_discount_bps', percentToBps(l.trade_discount_pct)),
	...given('scheme_discount_paise', rupeesToPaise(l.scheme_discount_rupees)),
	...given('cash_discount_bps', percentToBps(l.cash_discount_pct))
});

const billChargeHead = (c: BillChargeForm) => ({
	kind: c.kind,
	label: blank(c.label),
	gst_rate_bps: slabFromText(c.gst_rate_slab) ?? null
});

export const toBillBody = (f: Form<typeof billFormSchema>): BillBody => ({
	supplier_id: f.supplier_id,
	invoice_no: f.invoice_no,
	bill_date: f.bill_date,
	itc_eligible: f.itc_eligible,
	invoice_total_paise: rupeesToPaise(f.invoice_total_rupees),
	lines: f.lines.map((l) => ({ ...billLineFigures(l), qty: l.qty })),
	...(f.charges.length
		? {
				charges: f.charges.map((c) => ({
					...billChargeHead(c),
					amount_paise: rupeesToPaise(c.amount_rupees)
				}))
			}
		: {}),
	...given('tcs_paise', rupeesToPaise(f.tcs_rupees))
});

/**
 * What the form sends to be worked out while it is typed: nothing until there is a supplier and a line. A figure not
 * typed yet is left out, and Go leaves that line or charge out of the totals.
 */
export function toBillPreviewBody(
	f: Omit<Form<typeof billFormSchema>, 'invoice_no' | 'bill_date'>
): BillPreviewBody | undefined {
	if (!f.supplier_id || !f.lines.length) return undefined;
	return {
		supplier_id: f.supplier_id,
		itc_eligible: f.itc_eligible,
		...given('invoice_total_paise', rupeesToPaise(f.invoice_total_rupees)),
		// a line with no rate yet is sent without its quantity, so Go leaves it out of the totals
		lines: f.lines.map((l) => {
			const { rate_paise, ...line } = billLineFigures(l);
			return rate_paise > 0 ? { ...line, rate_paise, ...given('qty', l.qty) } : line;
		}),
		...(f.charges.length
			? {
					charges: f.charges.map((c) => ({
						...billChargeHead(c),
						...given('amount_paise', rupeesToPaise(c.amount_rupees))
					}))
				}
			: {}),
		...given('tcs_paise', rupeesToPaise(f.tcs_rupees))
	};
}

export const toPaymentBody = (f: PaymentForm): PaymentBody => ({
	supplier_id: f.supplier_id,
	amount_paise: rupeesToPaise(f.amount_rupees),
	method: f.method,
	reference: blank(f.reference),
	paid_on: f.paid_on,
	applications: toApplications(f.applications)
});

/**
 * Go stamps every line's rate, HSN, GST and tax, so a line says only what goes back: a stock line its product and batch
 * and how many; a short note the bill line and how many short; a rate-difference note the bill line, the units and the
 * difference per unit (the one rate Go takes from the caller).
 */
export const toDebitNoteBody = (f: Form<typeof debitNoteFormSchema>): DebitNoteBody => ({
	supplier_id: f.supplier_id,
	bill_id: blank(f.bill_id),
	reason: f.reason,
	note_date: blank(f.note_date ?? ''),
	reason_text: blank(f.reason_text),
	lines: f.lines.map((l) =>
		returnTakesStock(f.reason)
			? { product_id: blank(l.product_id), batch_id: blank(l.batch_id), qty: l.qty }
			: {
					bill_line_no: l.bill_line_no,
					qty: l.qty,
					...(f.reason === 'rate_difference' ? { rate_paise: rupeesToPaise(l.rate_rupees) } : {})
				}
	)
});

/**
 * The lines of a bill a short or rate-difference note can name: a place on the bill (from 1) and what it says. A short
 * note takes units, so it is offered only what earlier debit notes left of a line.
 */
export const billLineChoices = (
	b: Pick<PurchaseBillDto, 'lines'>,
	reason: string
): Array<{ value: string; label: string; qty: number; ratePaise: number }> =>
	b.lines
		.map((l, i) => ({
			value: String(i + 1),
			label: `Line ${i + 1} · ${l.description} · ${l.qty} at ${formatMoney(l.rate_paise)}${l.discount_paise ? ` · ${formatMoney(l.taxable_paise)} after discount` : ''}`,
			qty: reason === 'short' ? (l.debitable_qty ?? l.qty) : l.qty,
			ratePaise: l.rate_paise
		}))
		.filter((c) => c.qty > 0);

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

/** The rows Go leaves out of a preview because they are still being filled in; undefined when it counts them all. */
export function billLeftOutText(f: z.output<typeof billFormSchema>): string | undefined {
	const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
	const lines = f.lines.filter((l) => !(l.qty > 0 && l.rate_rupees > 0)).length;
	const charges = f.charges.filter(
		(c) => !(c.amount_rupees > 0) || (c.kind === 'other' && !c.label.trim())
	).length;
	const parts = [
		lines && `${count(lines, 'line')} with no quantity or rate`,
		charges && `${count(charges, 'charge')} with no amount or, for Other, no label`
	].filter(Boolean);
	return parts.length ? `Not in these totals: ${parts.join(', ')}.` : undefined;
}
