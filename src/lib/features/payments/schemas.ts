/**
 * Payments as Go sends them: the generated contract. The Payments app has two halves. Receivables are what customers
 * owe, one row per invoice, with a due date and a status Go derives on the company's business date (only `overdue` is
 * red). Cheques are the register: an instrument with a life (`in_hand`, `deposited`, `cleared` or `bounced`, or
 * `returned`) before it is money, and a payment is written only when it clears.
 *
 * The request schemas are the FORMS (what a person types, money in rupees); the gateway turns them into Go's bodies
 * (paise).
 */
import { z } from 'zod';
import { billSlabFromText } from '#lib/utils/gst-slabs.ts';
import type { OPENING_WORDS } from '#lib/components/feedback/opening-words.ts';
import {
	type BounceChequeRequest,
	type ChangeDueDateRequest,
	ChequeDto as GoCheque,
	type CreateDepositSlipRequest,
	CreatedIdResponse,
	CustomerStatementDto,
	type DepositSlipDayRequest,
	type FillOpeningBillNumberRequest,
	DepositSlipDto as GoDepositSlip,
	ListChequesResponse as GoListChequesResponse,
	ListDepositSlipsResponse as GoListDepositSlipsResponse,
	ListOrdersResponse as GoListOrdersResponse,
	ListReceivablesResponse as GoListReceivablesResponse,
	type LogReminderRequest,
	ReceivableDetailDto as GoReceivableDetail,
	ReceivableDto as GoReceivable,
	OpeningReceivableDto as GoOpeningReceivable,
	MintCreditNoteResponse,
	type MintOpeningCreditNoteRequest,
	type SetDepositSlipChequesRequest,
	type RecordChequeRequest,
	RecordChequeSeriesResponse,
	type RecordChequeSeriesRequest,
	type ReturnChequeRequest,
	type SetChequeAllocationsRequest
} from '#lib/api/generated/contract/orders.ts';

// ── Records ─────────────────────────────────────────────────────────

export const receivableSchema = GoReceivable;
export type ReceivableDto = z.output<typeof receivableSchema>;
/**
 * `GET /orders/receivables/{invoiceId}` answers one invoice's receivable: it names its invoice and its order (an
 * opening receivable, `document_kind: opening`, is another resource, `GET /orders/opening-receivables/{id}`).
 */
export const receivableDetailSchema = GoReceivableDetail.and(
	z.object({
		document_kind: z.literal('invoice'),
		invoice_id: z.string().uuid(),
		order_id: z.string().uuid()
	})
);
export type ReceivableDetail = z.output<typeof receivableDetailSchema>;
/**
 * What a customer owed at the cut-over to LeadKart, imported from the old books (workbook importer): one open bill
 * (`kind: bill`) or the ledger difference. It takes receipts (`full`, `refund`), never a cheque allocation; a
 * negative `open_paise` is an opening credit (an advance received).
 */
export const openingReceivableSchema = GoOpeningReceivable;

export const openingCreditNoteResponseSchema = MintCreditNoteResponse;

const billedHasValue = (l: { supply: 'billed' | 'free'; unit_value_rupees: number }) =>
	l.supply === 'free' || l.unit_value_rupees > 0;

/** A return against an opening bill: there is no invoice to read, so each line names the batch and its value. */
export const openingReturnFormSchema = z.object({
	reason: z.string().trim().min(1, 'form.errors.reasonRequired').max(1000),
	lines: z
		.array(
			z
				.object({
					product_id: z.string(),
					batch_id: z.string(),
					label: z.string(),
					qty: z.number({ error: 'form.required' }).int().min(1, 'form.required'),
					condition: z.enum(['saleable', 'expired', 'damaged']),
					// free packs came without money, so they go back without any
					supply: z.enum(['billed', 'free']),
					unit_value_rupees: z.number({ error: 'form.required' }).min(0, 'form.required'),
					// a select holds text: empty until the rate printed on the old bill is chosen
					gst_rate: z.string().refine((v) => billSlabFromText(v) !== undefined, 'form.required')
				})
				.refine(billedHasValue, {
					path: ['unit_value_rupees'],
					message: 'form.required'
				})
		)
		.min(1, 'form.required')
});
export type OpeningReturnForm = z.output<typeof openingReturnFormSchema>;
export type OpeningReturnBody = z.input<typeof MintOpeningCreditNoteRequest>;
export type OpeningReceivable = z.output<typeof openingReceivableSchema>;
export const listReceivablesResponseSchema = GoListReceivablesResponse;
export type ReceivableStatus = ReceivableDto['status'];
type AgeingBucket = ReceivableDto['bucket'];

export const chequeSchema = GoCheque;
export type ChequeDto = z.output<typeof chequeSchema>;
export const listChequesResponseSchema = GoListChequesResponse;
export type ChequeState = ChequeDto['state'];
export type ChequeLegal = NonNullable<ChequeDto['legal']>;
export const createdIdSchema = CreatedIdResponse;

/** A bank deposit slip, with its cheques on the one read. */
export const depositSlipSchema = GoDepositSlip;
export type DepositSlipDto = z.output<typeof depositSlipSchema>;
export type DepositSlipChequeDto = NonNullable<DepositSlipDto['cheques']>[number];
export const listDepositSlipsResponseSchema = GoListDepositSlipsResponse;

/** The orders a customer's token cheque can pay (`quotation_approved`): Go's order list, read as-is. */
export const listOrdersResponseSchema = GoListOrdersResponse;
export type OrderOfCustomer = z.output<typeof listOrdersResponseSchema>['items'][number];

/** Go's request bodies, as generated (what the gateway sends; the forms below are what a person types). */
export type CreateDepositSlipBody = z.input<typeof CreateDepositSlipRequest>;
export type SlipDayBody = z.input<typeof DepositSlipDayRequest>;
export type SetSlipChequesBody = z.input<typeof SetDepositSlipChequesRequest>;
export type ChangeDueDateBody = z.input<typeof ChangeDueDateRequest>;
export type LogReminderBody = z.input<typeof LogReminderRequest>;
/** An opening bill's number, added once to a bill an import landed without one (lane OA). */
export type FillOpeningBillNumberBody = z.input<typeof FillOpeningBillNumberRequest>;
export type RecordChequeBody = z.input<typeof RecordChequeRequest>;
export type RecordChequeSeriesBody = z.input<typeof RecordChequeSeriesRequest>;
export const recordChequeSeriesResponseSchema = RecordChequeSeriesResponse;
export type SetChequeAllocationsBody = z.input<typeof SetChequeAllocationsRequest>;
export type BounceChequeBody = z.input<typeof BounceChequeRequest>;
export type ReturnChequeBody = z.input<typeof ReturnChequeRequest>;

/** The channels a reminder is logged on, and the reasons a bank returns a cheque, in Go's order. */
export const REMINDER_CHANNELS = ['whatsapp', 'call', 'email', 'visit', 'other'] as const;
const RETURN_REASONS = [
	'insufficient_funds',
	'exceeds_arrangement',
	'payment_stopped',
	'account_closed',
	'signature_mismatch',
	'technical'
] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

// ── Lists ───────────────────────────────────────────────────────────

/** The lists of the app, as the path names them: `/payments/due`, `/payments/to-deposit`. */
export type PaymentView =
	| 'due'
	| 'customers'
	| 'receipts'
	| 'to-deposit'
	| 'post-dated'
	| 'stale'
	| 'in-clearing'
	| 'bounced'
	| 'settled'
	| 'cleared'
	| 'returned'
	| 'slips';

/** What the Due list filters by (Go: oldest due date first). */
export interface ListReceivablesParams {
	status?: 'not_due' | 'due_soon' | 'due_today' | 'overdue';
	bucket?: AgeingBucket;
	customer_lead_id?: string;
	/** The customer's name STARTS WITH this (3 to 100 characters). */
	customer?: string;
	/** Only the opening bills that miss this field (lane OA: an imported bill without its number). */
	missing?: keyof typeof OPENING_WORDS;
	/** The invoice number. */
	number?: string;
	issued_from?: string;
	issued_to?: string;
	outstanding_min?: number;
	outstanding_max?: number;
	cheque_in_hand?: boolean;
	owner?: string[];
	team?: string;
	sort?: 'due:asc' | 'outstanding:desc' | 'outstanding:asc' | 'issued:desc';
}

/** The cheque lists are Go's `view`; the path's hyphenated name maps to it. */
export type ChequeListView =
	| 'to_deposit'
	| 'post_dated'
	| 'stale'
	| 'in_clearing'
	| 'bounced'
	| 'settled'
	| 'cleared'
	| 'returned';
export interface ListChequesParams {
	view?: ChequeListView;
	customer_lead_id?: string;
	customer?: string;
	number?: string;
	cheque_from?: string;
	cheque_to?: string;
	amount_min?: number;
	amount_max?: number;
	bank?: string;
	sort?: 'cheque_date:asc' | 'cheque_date:desc' | 'amount:desc';
}

export interface ListDepositSlipsParams {
	bank_account?: string[];
	state?: ('draft' | 'deposited')[];
	date_from?: string;
	date_to?: string;
	number?: string;
	sort?: 'date:desc';
}

// ── Forms: money is typed in rupees and sent in paise ───────────────

export const dueDateFormSchema = z.object({
	due_on: z.string().min(1, 'form.required'),
	reason: z.string().trim().min(1, 'form.errors.reasonRequired').max(500)
});

export const reminderFormSchema = z.object({
	channel: z.enum(REMINDER_CHANNELS),
	note: z.string().max(500).optional()
});

const rupees = z.number().positive('form.required').max(10_000_000);

/** A cheque: who drew it, on which bank, its number and date, and how much. */
const chequeFormSchema = z.object({
	number: z.string().regex(/^\d{6}$/, 'form.errors.chequeNumber'),
	drawee_bank: z.string().trim().min(1, 'form.required').max(100),
	drawee_ifsc: z
		.string()
		.regex(/^([A-Z]{4}0[A-Z0-9]{6})?$/, 'form.errors.ifsc')
		.optional(),
	drawer_name: z.string().trim().min(1, 'form.required').max(150),
	amount_rupees: rupees,
	cheque_date: z.string().min(1, 'form.required'),
	/** The day it was collected, when that was not today (Go reads a blank as today). */
	received_on: z.string().optional(),
	notes: z.string().max(500).optional()
});

/** A cheque logged: the customer is picked, and the amount is allocated to what they owe. */
export const recordChequeFormSchema = chequeFormSchema.extend({
	customer_lead_id: z.string().uuid('form.required'),
	/** A post-dated set: this many cheques, one a month from the date, numbered on from this one (1 is a single cheque). */
	count: z.number().int().min(1, 'form.required').max(24)
});

/** Changing what a cheque pays has no typed field of its own: the allocation lines are the form. */
export const allocateFormSchema = z.object({});

/** Go's `cheque_complaint` step: the day the Section 138 complaint was filed (blank is today). */
export const complaintFormSchema = z.object({ filed_on: z.string().optional() });

export const bounceFormSchema = z.object({
	reason: z.enum(RETURN_REASONS),
	memo_received_on: z.string().optional(),
	bank_charge_rupees: z.number().min(0).max(1_000_000).optional(),
	/** Blank charges the company's standard bounce charge; 0 waives it. */
	customer_charge_rupees: z.number().min(0).max(1_000_000).optional(),
	/** The order that owes the charge: one the cheque pays, or (for a cheque that pays none) any open order of the customer. */
	charged_order_id: z.string().optional()
});

// The credit account form is `customer-account-form.ts`: the Leads page opens it, and this module is loaded whole.

/** A slip is never made empty: Go refuses to deposit one, and its number would be used up. */
const slipCheques = z.array(z.string()).min(1, 'form.errors.pickCheque');
export const slipFormSchema = z.object({
	bank_account_id: z.string().uuid('form.required'),
	cheque_ids: slipCheques
});
/** Changing a draft's cheques: the account stays. */
export const slipChequesFormSchema = z.object({ cheque_ids: slipCheques });

/** Clearing a slip: the cheques the bank did not pay stay in clearing. */
export const slipClearFormSchema = z.object({ except_cheque_ids: z.array(z.string()) });

export const returnFormSchema = z.object({
	reason: z.string().trim().min(1, 'form.errors.reasonRequired').max(300)
});

export const noticeFormSchema = z.object({
	sent_on: z.string().min(1, 'form.required'),
	served_on: z.string().optional()
});

/**
 * What the cancel-receipt dialog asks: why, and (only while Go offers them) what its order does and, when the order is
 * cancelled with other money on it, what happens to that money. `askOrder` / `askMoney` are read when it is checked, so a
 * choice Go began to offer after the screen was drawn is required from then on; nothing is preselected.
 */
export const cancelReceiptFormSchema = (askOrder: () => boolean, askMoney: () => boolean) =>
	z
		.object({
			reason: z.string().trim().min(1, 'form.required').max(500, 'form.tooLong'),
			order: z.string(),
			money: z.string(),
			refund_method: z.string(),
			refund_reference: z.string().max(100, 'form.tooLong'),
			refund_day: z.string()
		})
		.superRefine((v, ctx) => {
			if (askOrder() && v.order === '')
				ctx.addIssue({ code: 'custom', path: ['order'], message: 'form.errors.chooseOrder' });
			if (askOrder() && v.order === 'cancel_order' && askMoney() && v.money === '')
				ctx.addIssue({ code: 'custom', path: ['money'], message: 'form.errors.chooseMoney' });
		});

/** What one customer owes and why, over a range of days: Go's figures, never re-added here. */
export const customerStatementSchema = CustomerStatementDto;
export type CustomerStatement = z.output<typeof customerStatementSchema>;
