/**
 * Purchase as Go sends it: the generated contract, unchanged. The supplier side of the company: suppliers and
 * manufacturers, purchase orders, goods in, bills, payments, returns, packing material and job work. The forms below
 * are what a person types (rupees, calendar dates); the gateway turns them into Go's bodies (paise, ISO dates).
 */
import { z } from 'zod';
import {
	type FillOpeningBillNumberRequest,
	OpeningPayableDto,
	PurchaseAgeing,
	PurchaseBalances,
	PurchaseBill,
	PurchaseBillPage,
	PurchaseBillPreview,
	type PurchaseBillPreviewRequest,
	type PurchaseBillRequest,
	PurchaseChallan,
	PurchaseChallanPage,
	type PurchaseChallanReceiptRequest,
	type PurchaseChallanRequest,
	PurchaseCreatedResponse,
	type PurchaseCreditNoteRequest,
	PurchaseDebitNote,
	PurchaseDebitNotePage,
	type PurchaseDebitNoteRequest,
	PurchaseGoodsReceipt,
	PurchaseGoodsReceiptPage,
	type PurchaseGoodsReceiptRequest,
	PurchaseItc04,
	PurchaseLedgerPage,
	PurchaseMaterial,
	type PurchaseMaterialAdjustRequest,
	PurchaseMaterialOptions,
	PurchaseMaterialPage,
	type PurchaseMaterialRequest,
	PurchaseMovementPage,
	PurchaseOrder,
	PurchaseOrderPage,
	type PurchaseOrderRequest,
	type PurchaseOrderEditRequest,
	PurchasePayablePage,
	PurchasePayment,
	PurchasePaymentPage,
	type PurchasePaymentRequest,
	PurchaseSupplier,
	PurchaseSupplierOptions,
	PurchaseSupplierPage,
	type PurchaseSupplierRequest
} from '#lib/api/generated/contract/purchase.ts';
import { requiredText } from '#lib/api/form-field-rules.ts';
import { checkApplications } from '#lib/utils/oldest-bill-first.ts';
import { expiryMonthEnd } from '#lib/utils/expiry-month.ts';

// ── Records and pages (Go's schemas) ────────────────────────────────

export const supplierSchema = PurchaseSupplier;
export type Supplier = z.output<typeof PurchaseSupplier>;
export const supplierPageSchema = PurchaseSupplierPage;
export type SupplierRow = z.output<typeof PurchaseSupplierPage>['items'][number];
export const supplierOptionsSchema = PurchaseSupplierOptions;
export type SupplierOptions = z.output<typeof PurchaseSupplierOptions>;
export const ledgerPageSchema = PurchaseLedgerPage;
export type LedgerEntry = z.output<typeof PurchaseLedgerPage>['items'][number];

export const materialSchema = PurchaseMaterial;
export type Material = z.output<typeof PurchaseMaterial>;
export const materialPageSchema = PurchaseMaterialPage;
export type MaterialRow = z.output<typeof PurchaseMaterialPage>['items'][number];
export const materialOptionsSchema = PurchaseMaterialOptions;
export type MaterialOptions = z.output<typeof PurchaseMaterialOptions>;
export const movementPageSchema = PurchaseMovementPage;
export type MaterialMovement = z.output<typeof PurchaseMovementPage>['items'][number];

export const orderSchema = PurchaseOrder;
export type PurchaseOrderDto = z.output<typeof PurchaseOrder>;
export const orderPageSchema = PurchaseOrderPage;
export type OrderRow = z.output<typeof PurchaseOrderPage>['items'][number];
export type OrderState = PurchaseOrderDto['state'];

export const receiptSchema = PurchaseGoodsReceipt;
export type GoodsReceipt = z.output<typeof PurchaseGoodsReceipt>;
export const receiptPageSchema = PurchaseGoodsReceiptPage;
export type ReceiptRow = z.output<typeof PurchaseGoodsReceiptPage>['items'][number];

export const billSchema = PurchaseBill;
/** What Go works a bill out to before it is saved. */
export const billPreviewSchema = PurchaseBillPreview;
export type BillPreview = z.output<typeof PurchaseBillPreview>;
export type PurchaseBillDto = z.output<typeof PurchaseBill>;
export const billPageSchema = PurchaseBillPage;
export type BillRow = z.output<typeof PurchaseBillPage>['items'][number];

export const paymentSchema = PurchasePayment;
export type SupplierPayment = z.output<typeof PurchasePayment>;
export const paymentPageSchema = PurchasePaymentPage;
export type PaymentRow = z.output<typeof PurchasePaymentPage>['items'][number];
export const payablePageSchema = PurchasePayablePage;
export type PayableRow = z.output<typeof PurchasePayablePage>['items'][number];
/**
 * What the company owed a supplier at the cut-over, imported from the old books (lane OA): one bill, the ledger
 * difference, or an on-account payment (money the supplier holds, a credit). Its own resource, never a bill; a bill
 * landed without its number names `bill_number` in `missing_fields`.
 */
export const openingPayableSchema = OpeningPayableDto;
export type OpeningPayable = z.output<typeof OpeningPayableDto>;
/** An opening bill's number, added once (fill-only). */
export type FillOpeningBillNumberBody = z.input<typeof FillOpeningBillNumberRequest>;
export const ageingSchema = PurchaseAgeing;
export type Ageing = z.output<typeof PurchaseAgeing>;

// `GET /purchase/summary` is Home's alone (`features/home/schemas.ts`): read here, every Home would load this module.

/**
 * `GET /purchase/reorder-suggestions`: the products and packing materials under their reorder level, less what is
 * already on order, with the last supplier, rate and date. The contract has no named schema for it (an inline
 * response), so it is spelled here; `tests/unit/contract/reorder-suggestions.test.ts` holds it to the contract.
 */
const reorderItemSchema = z
	.object({
		kind: z.enum(['product', 'material']),
		item_id: z.string().uuid(),
		name: z.string(),
		on_hand: z.number().int(),
		reorder_level: z.number().int(),
		on_order: z.number().int(),
		suggested_qty: z.number().int(),
		last_supplier_id: z.string().uuid().optional(),
		last_supplier_name: z.string().optional(),
		last_rate_paise: z.number().int().optional(),
		last_received_on: z.string().optional()
	})
	.passthrough();
export const reorderSchema = z
	.object({ items: z.array(reorderItemSchema), truncated: z.boolean() })
	.passthrough();
export type ReorderSuggestion = z.output<typeof reorderItemSchema>;

export const debitNoteSchema = PurchaseDebitNote;
export type DebitNote = z.output<typeof PurchaseDebitNote>;
export const debitNotePageSchema = PurchaseDebitNotePage;
export type DebitNoteRow = z.output<typeof PurchaseDebitNotePage>['items'][number];

export const challanSchema = PurchaseChallan;
export type Challan = z.output<typeof PurchaseChallan>;
export const challanPageSchema = PurchaseChallanPage;
export type ChallanRow = z.output<typeof PurchaseChallanPage>['items'][number];
export const balancesSchema = PurchaseBalances;
export type JobWorkBalances = z.output<typeof PurchaseBalances>;
export const itc04Schema = PurchaseItc04;
export type Itc04 = z.output<typeof PurchaseItc04>;

/** A create answers `{ id }` plus its document number and any warning (`past_sellable_cutoff`, `cash_over_limit`). */
export const createdSchema = PurchaseCreatedResponse;
export type Created = z.output<typeof PurchaseCreatedResponse>;

/** The two tables of the ITC-04 return a CSV file holds one of: 4 (goods sent) and 5A (goods received back). */
export type Itc04Table = '4' | '5A';

/** Go's request bodies, as generated (what the gateway sends; the forms below are what a person types). */
export type SupplierBody = z.input<typeof PurchaseSupplierRequest>;
export type MaterialBody = z.input<typeof PurchaseMaterialRequest>;
export type AdjustBody = z.input<typeof PurchaseMaterialAdjustRequest>;
export type OrderBody = z.input<typeof PurchaseOrderRequest>;
export type OrderEditBody = z.input<typeof PurchaseOrderEditRequest>;
export type ReceiptBody = z.input<typeof PurchaseGoodsReceiptRequest>;
export type BillBody = z.input<typeof PurchaseBillRequest>;
export type BillPreviewBody = z.input<typeof PurchaseBillPreviewRequest>;
export type PaymentBody = z.input<typeof PurchasePaymentRequest>;
export type DebitNoteBody = z.input<typeof PurchaseDebitNoteRequest>;
export type CreditNoteBody = z.input<typeof PurchaseCreditNoteRequest>;
export type ChallanBody = z.input<typeof PurchaseChallanRequest>;
export type ChallanReceiptBody = z.input<typeof PurchaseChallanReceiptRequest>;

// ── Vocabulary ──────────────────────────────────────────────────────

export const SUPPLIER_KINDS = [
	{ value: 'manufacturer', label: 'Manufacturer' },
	// a trader or distributor the company buys finished goods from (Go 5q): needs its drug licence
	{ value: 'supplier', label: 'Trader or distributor' },
	{ value: 'packing', label: 'Packing material supplier' },
	{ value: 'other', label: 'Other supplier' }
] as const;

export const MSME_CATEGORIES = [
	{ value: '', label: 'Not registered' },
	{ value: 'micro', label: 'Micro' },
	{ value: 'small', label: 'Small' },
	{ value: 'medium', label: 'Medium' }
] as const;

/** The ways a supplier is paid (the labels are the shared payment-method vocabulary). */
export const PAYMENT_METHODS = ['neft', 'rtgs', 'upi', 'cheque', 'cash'] as const;

export const RETURN_REASONS = [
	{ value: 'expired', label: 'Expired' },
	{ value: 'damaged', label: 'Damaged' },
	{ value: 'short', label: 'Short supply' },
	{ value: 'rate_difference', label: 'Rate difference' }
] as const;

export const LINE_KINDS = [
	{ value: 'product', label: 'Medicine' },
	{ value: 'material', label: 'Packing material' }
] as const;

// ── Forms: money in rupees, dates as typed calendar dates ───────────

const rupees = z.number().min(0, 'form.required').max(100_000_000);
/** a rate Go takes only above nothing; the editor keeps a blank one as 0 */
const positiveRate = z.number().min(0.01, 'form.required').max(100_000_000);
const optionalRupees = z.number().min(0).max(100_000_000).optional();
const qty = z.number().int().min(1, 'form.required').max(10_000_000);
const optionalDate = z.string().optional();
const requiredDate = z.string().min(1, 'form.required');

// a blank is allowed (not every supplier has one); a value must be the length the tax portal issues
const gstin = z
	.string()
	.trim()
	.toUpperCase()
	.refine((v) => !v || v.length === 15, 'purchase.errors.gstin');
const pan = z
	.string()
	.trim()
	.toUpperCase()
	.refine((v) => !v || v.length === 10, 'purchase.errors.pan');

const stateCode = z
	.string()
	.trim()
	.regex(/^\d{2}$/, 'purchase.errors.stateCode');

const supplierFormSchema = z.object({
	name: requiredText(200),
	kind: z.enum(['manufacturer', 'supplier', 'packing', 'other']),
	gstin,
	pan,
	state_code: stateCode,
	address: z.string().trim().max(500),
	phone: z.string().trim().max(30),
	email: z.string().trim().max(200),
	payment_terms_days: z.number().int().min(0).max(365),
	msme_udyam: z.string().trim().max(30),
	msme_category: z.enum(['', 'micro', 'small', 'medium']),
	drug_licence: z.string().trim().max(100),
	mfg_licence: z.string().trim().max(100)
});
export type SupplierForm = z.output<typeof supplierFormSchema>;

/**
 * The supplier form for a new supplier or a change to one. A supplier an import left without a state (`state_code` '',
 * BFF 5ac) keeps it open while other details are saved: Go's PATCH never forces it. A state chosen is still checked;
 * a new supplier, and one that has a state, need one.
 */
export const supplierFormSchemaFor = (supplier: { state_code: string } | undefined) =>
	supplier?.state_code === ''
		? supplierFormSchema.extend({ state_code: z.union([z.literal(''), stateCode]) })
		: supplierFormSchema;

export const materialFormSchema = z.object({
	name: requiredText(200),
	unit: requiredText(20),
	hsn: z.string().trim().max(8),
	/** one of the GST slabs, as the select holds it (the basis points as text) */
	gst_rate_slab: z.enum(['0', '500', '1800', '4000']),
	reorder_level: z.number().int().min(0).max(100_000_000)
});
export type MaterialForm = z.output<typeof materialFormSchema>;

export const adjustmentFormSchema = z.object({
	delta: z
		.number()
		.int()
		.refine((v) => v !== 0, 'form.required'),
	reason: z.string().trim().max(200)
});

/** One line of a purchase order as the editor holds it: what, how many (and free), at what rate in rupees. */
const orderLineFormSchema = z.object({
	kind: z.enum(['product', 'material']),
	item_id: z.string().min(1),
	label: z.string(),
	ordered_qty: qty,
	free_qty: z.number().int().min(0).max(10_000_000),
	rate_rupees: positiveRate
});
export type OrderLineForm = z.output<typeof orderLineFormSchema>;

export const orderFormSchema = z.object({
	supplier_id: z.string().min(1, 'form.required'),
	expected_on: optionalDate,
	notes: z.string().max(1000),
	lines: z.array(orderLineFormSchema).min(1, 'form.required')
});

const receiptLineFormSchema = z.object({
	kind: z.enum(['product', 'material']),
	item_id: z.string().min(1),
	label: z.string(),
	po_line_no: z.number().int().min(0),
	batch_number: z.string().trim().max(100),
	mfg_date: optionalDate,
	/** the month as printed on the carton (`03/2028`); the body sends that month's last day, which is what Go takes */
	expiry_month: z.string().trim(),
	mrp_rupees: optionalRupees,
	rate_rupees: rupees,
	received_qty: z.number().int().min(0).max(10_000_000),
	free_qty: z.number().int().min(0).max(10_000_000),
	rejected_qty: z.number().int().min(0).max(10_000_000),
	/**
	 * Who made a medicine bought from a trader or distributor, and their licence: Go needs both for a new batch (it
	 * takes the medicine's own maker when the name is left blank). Blank is not sent.
	 */
	manufacturer_name: z.string().trim().max(200).optional(),
	manufacturing_licence_number: z.string().trim().max(100).optional()
});
export type ReceiptLineForm = z.output<typeof receiptLineFormSchema>;

/** A medicine line puts stock into a batch: Go needs the batch, both dates and the MRP (a packing material has none). */
export const lineNeedsBatch = (l: Pick<ReceiptLineForm, 'kind'>): boolean => l.kind === 'product';
const batchComplete = (l: ReceiptLineForm): boolean =>
	!lineNeedsBatch(l) ||
	(l.batch_number !== '' &&
		Boolean(l.mfg_date) &&
		expiryMonthEnd(l.expiry_month) !== undefined &&
		Boolean(l.mrp_rupees));

export const receiptFormSchema = z
	.object({
		supplier_id: z.string().min(1, 'form.required'),
		purchase_order_id: z.string(),
		supplier_ref: requiredText(100),
		received_on: requiredDate,
		notes: z.string().max(1000),
		lines: z.array(receiptLineFormSchema).min(1, 'form.required')
	})
	.superRefine((v, ctx) => {
		// goods taken in are paid for at a rate; a line only rejected or free has none
		if (v.lines.some((l) => l.received_qty > 0 && !(l.rate_rupees > 0)))
			ctx.addIssue({ code: 'custom', path: ['lines'], message: 'purchase.errors.lineRate' });
		if (v.lines.every(batchComplete)) return;
		ctx.addIssue({ code: 'custom', path: ['lines'], message: 'purchase.errors.batchLine' });
	});

/** a discount in percent; off (0) until typed */
const discountPct = z.number().min(0).max(100);
const billLineFormSchema = z.object({
	grn_id: z.string().min(1),
	grn_line_no: z.number().int().min(1),
	label: z.string(),
	qty,
	rate_rupees: positiveRate,
	trade_discount_pct: discountPct,
	scheme_discount_rupees: z.number().min(0).max(100_000_000),
	cash_discount_pct: discountPct
});
export type BillLineForm = z.output<typeof billLineFormSchema>;

/** A charge on the bill's header (freight, packing, insurance or another, which is named). */
const billChargeFormSchema = z.object({
	kind: z.enum(['freight', 'packing', 'insurance', 'other']),
	label: z.string().max(60),
	amount_rupees: z.number().min(0.01, 'form.required').max(100_000_000),
	/** a GST slab in basis points as text; blank is a charge without GST */
	gst_rate_slab: z.string()
});
export type BillChargeForm = z.output<typeof billChargeFormSchema>;

export const billFormSchema = z.object({
	supplier_id: z.string().min(1, 'form.required'),
	invoice_no: requiredText(100),
	bill_date: requiredDate,
	itc_eligible: z.boolean(),
	/** the total printed on the supplier's invoice: Go's figure must come within a rupee of it */
	invoice_total_rupees: rupees,
	lines: z.array(billLineFormSchema).min(1, 'form.required'),
	charges: z
		.array(billChargeFormSchema)
		.max(10)
		.refine((all) => all.every((c) => c.kind !== 'other' || c.label.trim() !== ''), {
			message: 'purchase.errors.chargeLine'
		}),
	tcs_rupees: z.number().min(0).max(100_000_000)
});

export const paymentFormSchema = z
	.object({
		supplier_id: z.string().min(1, 'form.required'),
		amount_rupees: z.number().positive('form.required').max(100_000_000),
		method: z.enum(PAYMENT_METHODS),
		reference: z.string().trim().max(100),
		paid_on: requiredDate,
		/** the bills the payment settles, rupees against each; left empty, the amount waits on account */
		// each line is a bill, or an opening bill (what was owed before LeadKart): Go says which in `target_kind`
		applications: z.array(
			z.object({
				kind: z.enum(['bill', 'opening']),
				id: z.string().min(1),
				amount_rupees: rupees
			})
		)
	})
	.superRefine(checkApplications);
export type PaymentForm = z.output<typeof paymentFormSchema>;

/**
 * A return line. Go stamps the rate, HSN, GST and tax of every line, so a line says only WHAT goes back: a stock return
 * (expired, damaged) names the medicine and the batch the units leave; a short or rate-difference note names the line of
 * the bill it is about (`bill_line_no`, the line's place on the bill, from 1). A rate-difference note also says the
 * difference per unit.
 */
const debitNoteLineFormSchema = z.object({
	product_id: z.string(),
	batch_id: z.string(),
	/** the line's place on the bill (from 1): a short or rate-difference line; 0 on a stock line */
	bill_line_no: z.number().int().min(0),
	/** the name a person reads (the medicine and batch, or the bill line) */
	label: z.string(),
	/** a stock line's units set apart in its batch: no more than that goes back */
	held_qty: z.number().int().min(0),
	qty,
	/** the difference per unit of a rate-difference note, at most the billed rate; 0 where Go stamps the rate */
	rate_rupees: z.number().min(0).max(100_000_000)
});
export type DebitNoteLineForm = z.output<typeof debitNoteLineFormSchema>;

/** Go: `expired` and `damaged` take units out of a batch; `short` and `rate_difference` have no stock lines. */
export const returnTakesStock = (reason: string): boolean =>
	reason === 'expired' || reason === 'damaged';

const returnLineComplete = (reason: string, l: DebitNoteLineForm): boolean => {
	if (returnTakesStock(reason))
		return l.product_id !== '' && l.batch_id !== '' && l.qty <= l.held_qty;
	return l.bill_line_no > 0 && (reason !== 'rate_difference' || l.rate_rupees > 0);
};

export const debitNoteFormSchema = z
	.object({
		supplier_id: z.string().min(1, 'form.required'),
		bill_id: z.string(),
		reason: z.enum(['expired', 'damaged', 'short', 'rate_difference']),
		note_date: optionalDate,
		reason_text: z.string().trim().max(500),
		lines: z.array(debitNoteLineFormSchema).min(1, 'form.required')
	})
	.superRefine((v, ctx) => {
		// a short or rate-difference note is against a bill: its lines are the bill's
		if (!returnTakesStock(v.reason) && v.bill_id === '')
			ctx.addIssue({ code: 'custom', path: ['bill_id'], message: 'purchase.errors.returnBill' });
		if (v.lines.every((l) => returnLineComplete(v.reason, l))) return;
		ctx.addIssue({ code: 'custom', path: ['lines'], message: 'purchase.errors.returnLine' });
	});

export const creditNoteFormSchema = z.object({
	supplier_credit_ref: requiredText(100),
	credit_note_date: requiredDate,
	amount_rupees: z.number().positive('form.required').max(100_000_000),
	tax: z.array(
		z.object({
			gst_rate_bps: z.number().int(),
			taxable_rupees: rupees,
			cgst_rupees: rupees,
			sgst_rupees: rupees,
			igst_rupees: rupees
		})
	)
});

const challanLineFormSchema = z.object({
	material_id: z.string().min(1),
	label: z.string(),
	qty_sent: qty,
	value_rupees: rupees
});
export type ChallanLineForm = z.output<typeof challanLineFormSchema>;

export const challanFormSchema = z.object({
	job_worker_id: z.string().min(1, 'form.required'),
	challan_date: requiredDate,
	purpose: z.string().max(500),
	lines: z.array(challanLineFormSchema).min(1, 'form.required')
});

const challanReceiptLineFormSchema = z.object({
	line_no: z.number().int().min(1),
	label: z.string(),
	qty_returned: z.number().int().min(0),
	qty_consumed: z.number().int().min(0)
});
export type ChallanReceiptLineForm = z.output<typeof challanReceiptLineFormSchema>;

export const challanReceiptFormSchema = z.object({
	received_on: requiredDate,
	challan_ref: z.string().trim().max(100),
	fg_description: z.string().trim().max(200),
	fg_qty: z.number().int().min(0).max(100_000_000),
	lines: z.array(challanReceiptLineFormSchema).min(1)
});

/** The query of the Supplier payments list: Go's names, a repeatable one an array (`purchase.supplier_payments`). */
export interface PaymentsParams {
	sort?: string;
	status?: string[];
	method?: string[];
	paid_from?: string;
	paid_to?: string;
	supplier_id?: string;
	/** a payment number as printed, a reference or the start of a supplier's name: 2 to 100 characters */
	q?: string;
}

/** What the first page of payments carries beside its rows. */
export interface PaymentsMeta {
	/** the sort Go applied: shown when it differs from the address's */
	sort: string;
}
