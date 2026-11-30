/**
 * Purchase as Go sends it: the generated contract, unchanged. The supplier side of the company: suppliers and
 * manufacturers, purchase orders, goods in, bills, payments, returns, packing material and job work. The forms below
 * are what a person types (rupees, calendar dates); the gateway turns them into Go's bodies (paise, ISO dates).
 */
import { z } from 'zod';
import {
	PurchaseAgeing,
	PurchaseSummary,
	PurchaseBalances,
	PurchaseBill,
	PurchaseBillPage,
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
	PurchasePayablePage,
	PurchasePayment,
	PurchasePaymentPage,
	type PurchasePaymentRequest,
	PurchaseSupplier,
	PurchaseSupplierOptions,
	PurchaseSupplierPage,
	type PurchaseSupplierRequest
} from '#lib/api/generated/index.ts';
import { requiredText } from '#lib/api/request-schema.ts';
import { expiryMonthEnd } from '#lib/utils/expiry-month.ts';

// ── Records and pages (Go's schemas) ────────────────────────────────

export const supplierSchema = PurchaseSupplier;
export type Supplier = z.output<typeof PurchaseSupplier>;
export const supplierPageSchema = PurchaseSupplierPage;
export type SupplierRow = z.output<typeof PurchaseSupplierPage>['items'][number];
export const supplierOptionsSchema = PurchaseSupplierOptions;
export type SupplierOption = z.output<typeof PurchaseSupplierOptions>['items'][number];
export const ledgerPageSchema = PurchaseLedgerPage;
export type LedgerEntry = z.output<typeof PurchaseLedgerPage>['items'][number];

export const materialSchema = PurchaseMaterial;
export type Material = z.output<typeof PurchaseMaterial>;
export const materialPageSchema = PurchaseMaterialPage;
export type MaterialRow = z.output<typeof PurchaseMaterialPage>['items'][number];
export const materialOptionsSchema = PurchaseMaterialOptions;
export type MaterialOption = z.output<typeof PurchaseMaterialOptions>['items'][number];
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
export type PurchaseBillDto = z.output<typeof PurchaseBill>;
export const billPageSchema = PurchaseBillPage;
export type BillRow = z.output<typeof PurchaseBillPage>['items'][number];

export const paymentSchema = PurchasePayment;
export type SupplierPayment = z.output<typeof PurchasePayment>;
export const paymentPageSchema = PurchasePaymentPage;
export type PaymentRow = z.output<typeof PurchasePaymentPage>['items'][number];
export const payablePageSchema = PurchasePayablePage;
export type PayableRow = z.output<typeof PurchasePayablePage>['items'][number];
export const ageingSchema = PurchaseAgeing;
export type Ageing = z.output<typeof PurchaseAgeing>;

/** `GET /purchase/summary`: what waits to be received, billed and paid (Home's Purchase card). */
export const summarySchema = PurchaseSummary;
export type PurchaseSummaryDto = z.output<typeof PurchaseSummary>;

export const debitNoteSchema = PurchaseDebitNote;
export type DebitNote = z.output<typeof PurchaseDebitNote>;
export const debitNotePageSchema = PurchaseDebitNotePage;
export type DebitNoteRow = z.output<typeof PurchaseDebitNotePage>['items'][number];

export const challanSchema = PurchaseChallan;
export type Challan = z.output<typeof PurchaseChallan>;
export const challanPageSchema = PurchaseChallanPage;
export type ChallanRow = z.output<typeof PurchaseChallanPage>['items'][number];
export const balancesSchema = PurchaseBalances;
export type JobWorkBalance = z.output<typeof PurchaseBalances>['items'][number];
export const itc04Schema = PurchaseItc04;
export type Itc04 = z.output<typeof PurchaseItc04>;

/** A create answers `{ id }` plus its document number and any warning (`past_sellable_cutoff`, `cash_over_limit`). */
export const createdSchema = PurchaseCreatedResponse;
export type Created = z.output<typeof PurchaseCreatedResponse>;

/** Go's request bodies, as generated (what the gateway sends; the forms below are what a person types). */
export type SupplierBody = z.input<typeof PurchaseSupplierRequest>;
export type MaterialBody = z.input<typeof PurchaseMaterialRequest>;
export type AdjustBody = z.input<typeof PurchaseMaterialAdjustRequest>;
export type OrderBody = z.input<typeof PurchaseOrderRequest>;
export type ReceiptBody = z.input<typeof PurchaseGoodsReceiptRequest>;
export type BillBody = z.input<typeof PurchaseBillRequest>;
export type PaymentBody = z.input<typeof PurchasePaymentRequest>;
export type DebitNoteBody = z.input<typeof PurchaseDebitNoteRequest>;
export type CreditNoteBody = z.input<typeof PurchaseCreditNoteRequest>;
export type ChallanBody = z.input<typeof PurchaseChallanRequest>;
export type ChallanReceiptBody = z.input<typeof PurchaseChallanReceiptRequest>;

// ── Vocabulary ──────────────────────────────────────────────────────

export const SUPPLIER_KINDS = [
	{ value: 'manufacturer', label: 'Manufacturer' },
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

export const supplierFormSchema = z.object({
	name: requiredText(200),
	kind: z.enum(['manufacturer', 'packing', 'other']),
	gstin,
	pan,
	state_code: z
		.string()
		.trim()
		.regex(/^\d{2}$/, 'purchase.errors.stateCode'),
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

export const materialFormSchema = z.object({
	name: requiredText(200),
	unit: requiredText(20),
	hsn: z.string().trim().max(8),
	gst_rate_percent: z.number().min(0).max(28),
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
	rate_rupees: rupees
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
	rejected_qty: z.number().int().min(0).max(10_000_000)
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
		if (v.lines.every(batchComplete)) return;
		ctx.addIssue({ code: 'custom', path: ['lines'], message: 'purchase.errors.batchLine' });
	});

const billLineFormSchema = z.object({
	grn_id: z.string().min(1),
	grn_line_no: z.number().int().min(1),
	label: z.string(),
	qty,
	rate_rupees: rupees
});
export type BillLineForm = z.output<typeof billLineFormSchema>;

export const billFormSchema = z.object({
	supplier_id: z.string().min(1, 'form.required'),
	invoice_no: requiredText(100),
	bill_date: requiredDate,
	itc_eligible: z.boolean(),
	/** the total printed on the supplier's invoice: Go's figure must come within a rupee of it */
	invoice_total_rupees: rupees,
	lines: z.array(billLineFormSchema).min(1, 'form.required')
});

export const paymentFormSchema = z.object({
	supplier_id: z.string().min(1, 'form.required'),
	amount_rupees: z.number().positive('form.required').max(100_000_000),
	method: z.enum(PAYMENT_METHODS),
	reference: z.string().trim().max(100),
	paid_on: requiredDate,
	/** bill id -> rupees against it; left empty, the amount waits on account */
	allocations: z.array(z.object({ bill_id: z.string().min(1), amount_rupees: rupees }))
});
export type PaymentForm = z.output<typeof paymentFormSchema>;

/**
 * A return line. A stock return (expired, damaged) names the medicine and the batch the units leave, and carries the
 * catalogue's GST and HSN for it; a short or rate-difference note has no stock, only a description, a quantity, a rate
 * and the GST rate the supplier's bill charged.
 */
const debitNoteLineFormSchema = z.object({
	product_id: z.string(),
	batch_id: z.string(),
	/** the name a person reads (the medicine and batch, or what the note is for) */
	label: z.string(),
	description: z.string().trim().max(200),
	hsn: z.string(),
	/** a stock line's units set apart in its batch: no more than that goes back */
	held_qty: z.number().int().min(0),
	gst_rate_percent: z.number().min(0).max(28).optional(),
	qty,
	rate_rupees: z.number().positive('form.required').max(100_000_000)
});
export type DebitNoteLineForm = z.output<typeof debitNoteLineFormSchema>;

/** Go: `expired` and `damaged` take units out of a batch; `short` and `rate_difference` have no stock lines. */
export const returnTakesStock = (reason: string): boolean =>
	reason === 'expired' || reason === 'damaged';

const returnLineComplete = (reason: string, l: DebitNoteLineForm): boolean =>
	returnTakesStock(reason)
		? l.product_id !== '' && l.batch_id !== '' && l.qty <= l.held_qty
		: l.description !== '' && l.gst_rate_percent !== undefined;

export const debitNoteFormSchema = z
	.object({
		supplier_id: z.string().min(1, 'form.required'),
		bill_id: z.string(),
		reason: z.enum(['expired', 'damaged', 'short', 'rate_difference']),
		lines: z.array(debitNoteLineFormSchema).min(1, 'form.required')
	})
	.superRefine((v, ctx) => {
		if (v.lines.every((l) => returnLineComplete(v.reason, l))) return;
		ctx.addIssue({ code: 'custom', path: ['lines'], message: 'purchase.errors.returnLine' });
	});

export const creditNoteFormSchema = z.object({ supplier_credit_ref: requiredText(100) });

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
