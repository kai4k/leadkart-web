/**
 * Orders and quotations as Go sends them: the generated contract. An order is made by approving a quotation, so there
 * is no order-create form; the state machine is Go's (`quotation_approved` > `token_paid` > `confirmed` > `packed` >
 * `invoiced` > `dispatched` > `delivered` > `complete`, and `cancelled` from any state that is not terminal).
 *
 * The request schemas are the FORMS (what a person types, in rupees); the gateway turns them into Go's bodies
 * (paise).
 */
import { z } from 'zod';
import {
	type CancelOrderRequest,
	ApproveQuotationResponse,
	CreateQuotationResponse,
	type CreateQuotationRequest,
	CreditNoteDetailDto,
	type CreditNoteDto,
	CustomerAccountDto as GoCustomerAccount,
	type SetCustomerAccountRequest,
	InvoiceDto,
	ListCreditNotesResponse,
	ListCustomerAccountsResponse,
	InvoiceOrderResponse,
	ListOrdersResponse as GoListOrdersResponse,
	ListPaymentsResponse,
	ListQuotationsResponse as GoListQuotationsResponse,
	MintCreditNoteResponse,
	type MintCreditNoteRequest,
	OrderDto as GoOrder,
	type OrderLineItemDto,
	type PackOrderRequest,
	type PaymentDto,
	QuotationDto as GoQuotation,
	RecordPaymentRequest,
	type ReviseQuotationRequest,
	CreatedIdResponse,
	ListWriteOffsResponse,
	PostWriteOffResponse,
	RecordPaymentResponse,
	type QuotationDiscount,
	QuotationPricingRulesDto,
	type WriteOffDto,
	ApplicableSchemesResponse
} from '#lib/api/generated/contract/orders.ts';
import { PickingListResponse } from '#lib/api/generated/contract/inventory.ts';

/** The free-quantity schemes a customer may take on each of the quoted products. */
export const applicableSchemesSchema = ApplicableSchemesResponse;

// ── Records ─────────────────────────────────────────────────────────

/** Every order and quotation carries the customer's name and its human number (`SO-0412`, `QT-0935`). */
export const orderSchema = GoOrder;
export type OrderDto = z.output<typeof orderSchema>;
export const quotationSchema = GoQuotation;
export type QuotationDto = z.output<typeof quotationSchema>;

/** What the cancel of an order sends: the reason, and (when Go offered a choice) what happens to the money. */
export type CancelOrderBody = z.input<typeof CancelOrderRequest>;

export const listOrdersResponseSchema = GoListOrdersResponse;
export const listQuotationsResponseSchema = GoListQuotationsResponse;

export const orderStateSchema = GoOrder.shape.state;
export type OrderState = z.output<typeof orderStateSchema>;
export const quotationStateSchema = GoQuotation.shape.state;
export type QuotationState = z.output<typeof quotationStateSchema>;

export type LineItem = z.output<typeof OrderLineItemDto>;

export type Payment = z.output<typeof PaymentDto>;
export const listPaymentsSchema = ListPaymentsResponse;
export const invoiceSchema = InvoiceDto;
export type Invoice = z.output<typeof invoiceSchema>;
export const invoiceOrderResponseSchema = InvoiceOrderResponse;
export const mintCreditNoteResponseSchema = MintCreditNoteResponse;
export const creditNoteDetailSchema = CreditNoteDetailDto;
export const createQuotationResponseSchema = CreateQuotationResponse;
export const approveQuotationResponseSchema = ApproveQuotationResponse;

/**
 * A customer's credit account and the position the confirm gate judges it by (Go's orders module owns it). The
 * quotation form shows the standard terms from it, and the Payments app reads and changes it.
 */
export const customerAccountSchema = GoCustomerAccount;
export type CustomerAccountDto = z.output<typeof customerAccountSchema>;
/** The Payments > Customers list: who owes or has an account set, longest overdue first (keyset). */
export const listCustomerAccountsSchema = ListCustomerAccountsResponse;
export type CustomerAccountRow = z.output<typeof listCustomerAccountsSchema>['items'][number];
export interface ListCustomerAccountsParams {
	hold?: 'auto' | 'on' | 'off';
	over_limit?: boolean;
	has_overdue?: boolean;
	owner?: string[];
	team?: string;
	customer?: string;
	phone?: string;
	gstin?: string;
	sort?: 'oldest_due:asc' | 'outstanding:desc';
}
export type SetCustomerAccountBody = z.input<typeof SetCustomerAccountRequest>;

/** Go's request bodies, as generated (what the gateway sends; the forms below are what a person types). */
export type CreateQuotationBody = z.input<typeof CreateQuotationRequest>;
export type ReviseQuotationBody = z.input<typeof ReviseQuotationRequest>;
export type PackOrderBody = z.input<typeof PackOrderRequest>;
export type MintCreditNoteBody = z.input<typeof MintCreditNoteRequest>;

/** The ways a customer pays, in Go's order: a receipt's hand methods, and a cheque, which is the register's. */
export const PAYMENT_METHODS = RecordPaymentRequest.shape.method.options;

/** `GET /orders/orders/{id}/credit-notes`: what was minted, newest first. */
export type CreditNote = z.output<typeof CreditNoteDto>;
export const listCreditNotesSchema = ListCreditNotesResponse;

/** `GET /inventory/orders/{id}/picking-lines`: what the order holds now, by batch. */
export type PickingLine = z.output<typeof PickingListResponse>['items'][number];
export const pickingListSchema = PickingListResponse;

/**
 * Go's customer search starts at three characters (LB-10), not the two of every other search box; the rest of the
 * rule (trimmed, counted as Go counts them, up to 100) is the shared `serverSearchText`.
 */
export const CUSTOMER_SEARCH_MIN = 3;

/** What the order and quotation lists filter by (Go: newest first; no search, no totals). Dates are `YYYY-MM-DD`. */
interface ListRecordsParams {
	customer_lead_id?: string;
	/** The customer's name STARTS WITH this (LB-10: 3 to 100 characters; 400 `customer_query_too_broad` past 2,000 matches). */
	customer?: string;
	placed_from?: string;
	placed_to?: string;
	/** A document number STARTS WITH this; the box sends it or `customer`, never both. */
	number?: string;
	/** paise */
	amount_min?: number;
	amount_max?: number;
	owner?: string[];
	team?: string;
	sort?: string;
}
export interface ListOrdersParams extends ListRecordsParams {
	status?: OrderState[];
	invoiced?: boolean;
	dispatched?: boolean;
	/** Go filters on short stock only; any other value is its 400 `invalid_filter`. */
	stock?: 'short';
}
export interface ListQuotationsParams extends ListRecordsParams {
	status?: QuotationState[];
	needs_approval?: boolean;
}

// ── Forms: money is typed in rupees and sent in paise ───────────────

const rupees = z.number().positive('form.required').max(10_000_000);

/**
 * One line of a quotation as the editor holds it: a product, how many, and the discount off its list rate in percent.
 * Every price comes from Go's product master (approvals, price integrity): the line sends only the product, the
 * quantity and the discount. The list rate and GST rate are kept for the live preview and the labels, never sent.
 * A member who may type a rate (`orders.quotations.override_rate`, where the company allows it) may set
 * `rate_rupees` instead: the line then sends that rate and no discount, and Go measures the discount from it.
 */
const quotationLineSchema = z.object({
	product_id: z.string().min(1),
	sku: z.string().min(1),
	description: z.string().optional(),
	quantity: z.number().int().min(1, 'form.required').max(1_000_000),
	/** the percent off the list rate (Go takes basis points: 8.5% = 850) */
	discount_pct: z
		.number()
		.min(0, 'form.errors.discountRange')
		.max(99.99, 'form.errors.discountRange'),
	/** the rate the discount is measured against (paise), from the product master; 0 = priced when saved */
	list_rate_paise: z.number().int().min(0),
	gst_rate_bps: z.number().int().min(0).max(10_000),
	/** a typed sale rate in rupees (0 = none: the list rate less the discount) */
	rate_rupees: z.number().min(0).max(10_000_000),
	/** the free-quantity scheme chosen for the line ('none' or absent: none) */
	scheme_id: z.string().optional()
});
export type QuotationLineForm = z.output<typeof quotationLineSchema>;

const quotationLinesSchema = z.array(quotationLineSchema).min(1, 'form.required');

/** The days of credit the rep quotes, when they differ from the customer's standard (blank is the standard). */
const quotedTermsDays = z.number().int().min(0).max(365).optional();

export const createQuotationSchema = z.object({
	customer_lead_id: z.string().min(1, 'form.required'),
	items: quotationLinesSchema,
	note: z.string().max(1000).optional(),
	credit_terms_days: quotedTermsDays
});

export const reviseQuotationSchema = z.object({
	items: quotationLinesSchema,
	note: z.string().max(1000).optional(),
	credit_terms_days: quotedTermsDays
});

export const reasonSchema = z.object({
	reason: z.string().trim().min(1, 'form.errors.reasonRequired').max(1000)
});

/** Pack: carrier, boxes, weight (kilograms typed, grams sent) and a delivery date that is in the future. */
export const packOrderSchema = z.object({
	carrier_name: z.string().trim().min(1, 'form.required').max(200),
	box_count: z.number().int().min(1, 'form.required').max(10_000),
	weight_kg: z.number().positive('form.required').max(100_000),
	expected_delivery_date: z.string().optional()
});
export type PackOrderForm = z.output<typeof packOrderSchema>;

/**
 * One row a credit note credits, as the form holds it (GOR-I6): the invoice line (0-based in `InvoiceDto.items`), what
 * it is and still stands for (shown, never sent). A row with a `batch_id` is goods returned from that batch: its packs
 * and their condition go to stock and Go values the units (`qty` is then the packs of that batch not yet returned). A
 * row without one corrects the value only, typed before GST in rupees. Go works out the line's heads.
 */
const creditNoteLineSchema = z
	.object({
		line: z.number().int().min(0),
		label: z.string(),
		qty: z.number().int(),
		rate_paise: z.number().int(),
		open_paise: z.number().int(),
		batch_id: z.string().optional(),
		free: z.boolean().optional(),
		condition: z.enum(['saleable', 'expired', 'damaged']),
		packs: z.number().int().min(0).optional(),
		value_rupees: z.number().min(0).max(10_000_000)
	})
	.refine((l) => !l.batch_id || (l.packs ?? 0) > 0, { path: ['packs'], message: 'form.required' })
	.refine((l) => l.batch_id || l.value_rupees > 0, {
		path: ['value_rupees'],
		message: 'form.required'
	});
export type CreditNoteLineForm = z.output<typeof creditNoteLineSchema>;

export const creditNoteFormSchema = z.object({
	reason: z.string().trim().min(1, 'form.errors.reasonRequired').max(1000),
	lines: z.array(creditNoteLineSchema).min(1, 'form.required')
});
export type CreditNoteForm = z.output<typeof creditNoteFormSchema>;

// ── Discount approvals and write-offs ───────────────────────────────

/** The quotation's current discount against the caller's own limit, and the approval on that revision. */
export type QuotationDiscount = z.output<typeof QuotationDiscount>;

/** Asking for a discount above your limit: a reason someone above you can judge (Go: 10 to 1000 characters). */
export const discountApprovalFormSchema = z.object({
	reason: z.string().trim().min(10, 'form.errors.reasonTooShort').max(1000)
});

/** Writing off an unpaid balance: the amount in rupees and why (Go: a request's reason is 10 to 1000 characters). */
export const writeOffFormSchema = z.object({
	amount_rupees: rupees,
	reason: z.string().trim().min(10, 'form.errors.reasonTooShort').max(1000)
});

export const createdIdResponseSchema = CreatedIdResponse;
export const recordPaymentResponseSchema = RecordPaymentResponse;
export const postWriteOffResponseSchema = PostWriteOffResponse;
export type PostWriteOffResult = z.output<typeof PostWriteOffResponse>;
export const listWriteOffsSchema = ListWriteOffsResponse;
/** One write-off voucher of an order (`WO-0001`): a non-GST settlement, never a credit note. */
export type WriteOff = z.output<typeof WriteOffDto>;
/**
 * The caller's own pricing rules (`GET /orders/quotations/pricing-rules`): their discount limit, the company's switch
 * and cap, and whether a typed rate is taken from them.
 */
export const pricingRulesSchema = QuotationPricingRulesDto;
export type PricingRules = z.output<typeof pricingRulesSchema>;

/**
 * What the cancel dialog asks: the reason, and (only while Go offers a choice) what happens to the money and, for a
 * refund, how and when. `asked` is read when it is checked, so a choice Go began to offer after the screen was drawn is
 * required from then on; the choice itself is never preselected.
 */
export const cancelOrderFormSchema = (asked: () => boolean) =>
	z
		.object({
			reason: z.string().trim().min(1, 'form.required').max(500, 'form.tooLong'),
			money: z.string(),
			refund_method: z.string(),
			refund_reference: z.string().max(100, 'form.tooLong'),
			refund_day: z.string()
		})
		.superRefine((v, ctx) => {
			if (asked() && v.money === '')
				ctx.addIssue({ code: 'custom', path: ['money'], message: 'form.errors.chooseMoney' });
		});
