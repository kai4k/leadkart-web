/**
 * The credit feature's contract: Go's generated receipt and credit-application shapes, one place for the orders,
 * payments, purchase and imports features that serve them. A request body is Go's (paise); what a person types is the
 * form of the feature that asks.
 */
import { z } from 'zod';
import {
	ApplyImportCreditsResponse as OrdersApplyImportCreditsResponse,
	CreatedNumberResponse,
	ImportCreditPreviewDto as OrdersImportCreditPreviewDto,
	type AdvanceRefundDto,
	type CreditApplicationDto,
	type RecordPaymentRequest,
	CustomerCreditsDto,
	ListCreditApplicationsResponse,
	ListReceiptsResponse,
	type CancelReceiptRequest,
	type HeldMoneyDto,
	type OrderEffectDto,
	type ReceiptCancelDto,
	type ReceiptRowDto,
	RecordReceiptRequest,
	RefundAdvanceRequest,
	ReceiptDto,
	RecordPaymentResponse
} from '#lib/api/generated/contract/orders.ts';
import {
	PurchaseCreditApplicationPage,
	PurchaseSupplierCredits
} from '#lib/api/generated/contract/purchase.ts';
import { rupeesToPaise } from '#lib/utils/money.ts';
import { MAX_APPLICATIONS } from '#lib/utils/settle.ts';

/** `POST /orders/receipts`: money received from a customer. */
export type RecordReceiptBody = z.input<typeof RecordReceiptRequest>;
/** The ways a receipt is received by hand; a cheque is the register's (`cheque_payment_use_register`). */
export const RECEIPT_METHODS = RecordReceiptRequest.shape.method.options;

/** The receipt a refund's undo answers with (to a reader of payments), as its GET. */
export const receiptSchema = ReceiptDto;

/** What an order's refund answers with (201). */
export const orderRefundSchema = RecordPaymentResponse;

/** What a create answers with: the new record's id and its number (`RCT-0001`). */
export const createdNumberSchema = CreatedNumberResponse;
export type CreatedNumber = z.output<typeof createdNumberSchema>;

// ── Applying credit (both sides) ─────────────────────────────────────

/** The two sides' answers, one per side: the same shape, each with its own document kinds. */
export const creditApplicationPageSchemas = {
	customer: ListCreditApplicationsResponse,
	supplier: PurchaseCreditApplicationPage
} as const;
export const partyCreditsSchemas = {
	customer: CustomerCreditsDto,
	supplier: PurchaseSupplierCredits
} as const;

/** One application of credit, or the reversal that undoes one (`reverses_id`), as either side lists it. */
export type CreditApplication = Omit<
	z.output<typeof CreditApplicationDto>,
	'source_kind' | 'target_kind'
> & { source_kind: string; target_kind: string };
/** A party's credits still to apply, one row per credit, oldest first. */
export interface PartyCredit {
	/** the credit's invoice belongs to a cancelled order whose money has not settled yet: it cannot be applied now (Go: 409 `order_settling`) */
	settling?: boolean;
	/** Go's `source_kind` on this side */
	source_kind: string;
	source_id: string;
	/** the document's number (maybe empty: an opening credit) */
	number: string;
	date: string;
	available_paise: number;
}
export interface PartyCredits {
	credit_to_apply_paise: number;
	credits: PartyCredit[];
}

/** The one filter a list of applications takes (Go refuses none or more than one: 400 `invalid_filter`). */
export type ApplicationFilter =
	{ source_id: string } | { target_id: string } | { party_id: string };

/** The credit a person sets against bills: what it is, and what is left of it. */
export interface CreditSource {
	/** Go's `source_kind` on this side (`payment`, `opening`, `debit_note`; `receipt`, `opening`, `invoice`) */
	kind: string;
	id: string;
	/** the document's number as people know it (maybe empty: an opening credit) */
	number: string;
	availablePaise: number;
}

/** Go's body of `POST .../credit-applications`: one source's credit set against bills, paise. */
export interface ApplyCreditBody {
	party_id: string;
	source_kind: string;
	source_id: string;
	applications: { target_kind: string; target_id: string; amount_paise: number }[];
}

/**
 * What the apply sheet asks: the amounts put against the bills (rupees), at least one above 0, together no more than the
 * credit that is left (`left` is read when it is checked, so a refetch that moved the credit is the credit it checks).
 */
export const applyCreditFormSchema = (left: () => number) =>
	z
		.object({
			applications: z.array(
				z.object({
					kind: z.enum(['invoice', 'bill', 'opening']),
					id: z.string().min(1),
					amount_rupees: z.number().min(0).max(100_000_000)
				})
			)
		})
		.superRefine((v, ctx) => {
			const taking = v.applications.filter((a) => a.amount_rupees > 0);
			const put = taking.reduce((sum, a) => sum + rupeesToPaise(a.amount_rupees), 0);
			if (taking.length === 0)
				ctx.addIssue({
					code: 'custom',
					path: ['applications'],
					message: 'applyCredit.errors.putSomething'
				});
			else if (put > left())
				ctx.addIssue({
					code: 'custom',
					path: ['applications'],
					message: 'applyCredit.errors.beyondCredit'
				});
			else if (taking.length > MAX_APPLICATIONS)
				ctx.addIssue({
					code: 'custom',
					path: ['applications'],
					message: 'purchase.errors.tooManyBills'
				});
		});

// ── Refunds ──────────────────────────────────────────────────────────

/** `POST /orders/receipts/{id}/refunds`: money on a receipt paid back. */
export type RefundAdvanceBody = z.input<typeof RefundAdvanceRequest>;
/** `POST /orders/orders/{id}/payments` with kind refund: an order's money paid back. */
export type RefundOrderBody = z.input<typeof RecordPaymentRequest>;
/** How money is paid back (a cheque included). */
const REFUND_METHODS = RefundAdvanceRequest.shape.method.options;

/** What the refund sheet asks (rupees typed): never more than `max` (read when checked), never nothing. */
export const refundFormSchema = (max: () => number) =>
	z
		.object({
			amount_rupees: z.number().positive('form.required').max(100_000_000),
			method: z.enum(REFUND_METHODS),
			reference: z.string().trim().max(100),
			refunded_on: z.string().min(1, 'form.required'),
			notes: z.string().max(2000)
		})
		.superRefine((v, ctx) => {
			if (rupeesToPaise(v.amount_rupees) > max())
				ctx.addIssue({
					code: 'custom',
					path: ['amount_rupees'],
					message: 'refund.errors.beyondCredit'
				});
		});

/** One advance refund of a receipt, or the reversal that undid one (`reverses_id`). */
export type AdvanceRefund = z.output<typeof AdvanceRefundDto>;

// ── Recording a receipt ──────────────────────────────────────────────

/** The methods the receipt sheet offers: the hand methods, and a cheque, which hands over to the register. */
const RECEIPT_SHEET_METHODS = [...RECEIPT_METHODS, 'cheque'] as const;

/**
 * What the receipt sheet asks (rupees typed): the customer, the money and how it came, and the bills it is set against
 * (a line per open bill; none for a token). The lines never add up to more than the amount.
 */
export const receiptFormSchema = z
	.object({
		customer_lead_id: z.string().min(1, 'form.required'),
		amount_rupees: z.number().positive('form.required').max(100_000_000),
		method: z.enum(RECEIPT_SHEET_METHODS),
		reference: z.string().trim().max(100),
		received_on: z.string().min(1, 'form.required'),
		notes: z.string().max(2000),
		applications: z.array(
			z.object({
				kind: z.enum(['invoice', 'opening']),
				id: z.string().min(1),
				amount_rupees: z.number().min(0).max(100_000_000)
			})
		)
	})
	.superRefine((v, ctx) => {
		const taking = v.applications.filter((a) => a.amount_rupees > 0);
		const put = taking.reduce((sum, a) => sum + rupeesToPaise(a.amount_rupees), 0);
		if (put > rupeesToPaise(v.amount_rupees))
			ctx.addIssue({
				code: 'custom',
				path: ['applications'],
				message: 'purchase.errors.beyondAmount'
			});
		else if (taking.length > MAX_APPLICATIONS)
			ctx.addIssue({
				code: 'custom',
				path: ['applications'],
				message: 'purchase.errors.tooManyBills'
			});
	});

// ── An import's credits, applied oldest first for every party ────────

/** What applying an import's credits would do, party by party (nothing is written reading it). */
export const importCreditPreviewSchema = OrdersImportCreditPreviewDto;
export type ImportCreditPreview = z.output<typeof OrdersImportCreditPreviewDto>;
/** What one confirm did: the parties applied and skipped, and what is left when the time budget ran out. */
export const applyImportCreditsSchema = OrdersApplyImportCreditsResponse;
export type ApplyImportCreditsResponse = z.output<typeof OrdersApplyImportCreditsResponse>;

// ── Receipts: the list, the record and what cancelling one asks ─────

/** `GET /orders/receipts`: a page of rows, the order of the page as Go applied it (`sort`). */
export const listReceiptsSchema = ListReceiptsResponse;
export type ReceiptRow = z.output<typeof ReceiptRowDto>;
export type Receipt = z.output<typeof ReceiptDto>;
/** What a cancel of an order or a receipt would free, and the choices Go offers for it now. */
export type HeldMoney = z.output<typeof HeldMoneyDto>;
export type ReceiptCancel = z.output<typeof ReceiptCancelDto>;
export type OrderEffect = z.output<typeof OrderEffectDto>;
/** What a receipt cancel does to its order, and what the money of an order does (Go's words). */
export type CancelReceiptBody = z.input<typeof CancelReceiptRequest>;
export type OrderChoice = NonNullable<CancelReceiptBody['order']>;
export type MoneyChoice = NonNullable<CancelReceiptBody['money']>;
export type RefundInstruction = NonNullable<CancelReceiptBody['refund']>;

/** The query of the receipts list: Go's names, a repeatable one an array. */
export interface ReceiptsParams {
	sort?: string;
	status?: string[];
	method?: string[];
	received_from?: string;
	received_to?: string;
	customer_lead_id?: string;
	order_id?: string;
	/** a number, a reference or the start of a customer's name: 2 to 100 characters */
	q?: string;
}

/** What the first page of receipts carries beside its rows. */
export interface ReceiptsMeta {
	/** the sort Go applied: shown when it differs from the address's */
	sort: string;
}

/** Why a failed order step of a receipt cancel is dismissed: 10 to 500 characters (Go: 422 `errors.reason`). */
export const DISMISS_REASON_MIN = 10;
export const DISMISS_REASON_MAX = 500;

/** What the dismiss dialog asks: Go's own limits (its 422 on `reason` still shows on the field). */
export const dismissEffectFormSchema = z.object({
	reason: z
		.string()
		.trim()
		.min(DISMISS_REASON_MIN, 'form.tooShort')
		.max(DISMISS_REASON_MAX, 'form.tooLong')
});
