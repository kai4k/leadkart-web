/**
 * Gateway of the credit feature: money received from a customer and set against what they owe, and the bills a credit
 * can be set against. Components never call it: they go through `queries.ts`. Every answer is parsed against Go's
 * generated contract.
 */
import type { z } from 'zod';
import { api } from '#lib/api/bff-client.ts';
import { requestExport, type ExportFormat } from '#lib/api/export-jobs.ts';
import { NetworkError } from '#lib/api/api-errors.ts';
import { whileInProgress } from '#lib/api/in-progress.ts';
import { orAlreadyDone } from '#lib/api/not-pending.ts';
import { ListReceivablesResponse } from '#lib/api/generated/contract/orders.ts';
import { PurchasePayablePage } from '#lib/api/generated/contract/purchase.ts';
import {
	cursorQuery,
	fetchAllPages,
	type CursorParams,
	MAX_PAGE_SIZE,
	toPage,
	type Page
} from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	createdNumberSchema,
	creditApplicationPageSchemas,
	partyCreditsSchemas,
	type ApplicationFilter,
	type ApplyCreditBody,
	type ApplyImportCreditsResponse,
	applyImportCreditsSchema,
	listReceiptsSchema,
	type CancelReceiptBody,
	type Receipt,
	type ReceiptRow,
	type ReceiptsMeta,
	type ReceiptsParams,
	importCreditPreviewSchema,
	type ImportCreditPreview,
	type CreatedNumber,
	type CreditApplication,
	type PartyCredits,
	type RecordReceiptBody,
	type RefundAdvanceBody,
	type RefundOrderBody,
	orderRefundSchema,
	receiptSchema
} from './schemas';
import { CREDIT_SIDES, type CreditSide } from './credit-sides';
import { commandHeader } from '#lib/api/command-header.ts';
import type { OpenBill } from '#lib/utils/oldest-bill-first.ts';

/**
 * Money received from a customer (`orders.payments.record`): 201 `{ id, number }`. With `order_id` it is the token of
 * an order waiting for one, saved whole and pending (the order takes it by event); `applications` set it against the
 * customer's invoices and opening bills as it is entered, what is not applied stays on their account. `commandId`
 * makes a resend of the same submit record it once.
 */
export const recordReceipt = (req: RecordReceiptBody, commandId: string): Promise<CreatedNumber> =>
	whileInProgress(() =>
		api.postJson('/v1/orders/receipts', req, createdNumberSchema, {
			headers: commandHeader(commandId)
		})
	);

/** What one read can honestly say: a party with more open bills than this is not settled from a form. */
const OPEN_BILLS_PAGES_MAX = 20;

/** Every page of a listing, or a failure: a read that stopped short is never a shorter list. */
async function readAll<T>(
	page: (
		cursor: string | undefined
	) => Promise<{ items: T[]; has_more: boolean; next_cursor?: string }>,
	signal?: AbortSignal
): Promise<T[]> {
	const all = await fetchAllPages(async (cursor) => toPage(await page(cursor), 'items'), {
		maxPages: OPEN_BILLS_PAGES_MAX,
		signal
	});
	if (all.truncated) throw new NetworkError(new Error('the open bills were not read to the end'));
	return all.items;
}

/** An invoice or opening bill of a customer, as the settlement sees it (its issue day is the bill date). */
const openBillOfReceivable = (
	r: z.output<typeof ListReceivablesResponse>['items'][number]
): OpenBill => ({
	id: r.document_id,
	kind: r.document_kind,
	number: r.invoice_number,
	due_on: r.due_on,
	bill_date: r.issued_at.slice(0, 10),
	outstanding_paise: r.outstanding_paise
});

type Payable = z.output<typeof PurchasePayablePage>['items'][number];
/** A supplier's bill is offered once it is cleared for payment and still owes. */
const isPayable = (r: Payable): boolean => r.review === 'ok' && r.outstanding_paise > 0;
/** A bill or opening bill of a supplier, as the settlement sees it. */
export const openBillOfPayable = (r: Payable): OpenBill => ({
	id: r.id,
	kind: r.kind === 'opening_bill' ? 'opening' : 'bill',
	number: r.number,
	reference: r.invoice_no,
	due_on: r.due_on,
	bill_date: r.bill_date,
	outstanding_paise: r.outstanding_paise
});

/**
 * Every bill of a party that still owes and is ready to be paid, every page followed. A read that stopped short is a
 * failure, never a shorter list: a settlement reconciled against bills not read would drop what a person typed. A
 * supplier's bill held for review (`needs_review`) cannot be paid yet and is left out.
 */
export async function listOpenBills(
	side: CreditSide,
	partyId: string,
	signal?: AbortSignal
): Promise<OpenBill[]> {
	if (side === 'customer') {
		const rows = await readAll(
			(cursor) =>
				api.get('/v1/orders/receivables', ListReceivablesResponse, {
					query: {
						customer_lead_id: partyId,
						...cursorQuery({ cursor, page_size: MAX_PAGE_SIZE })
					},
					signal
				}),
			signal
		);
		// an invoice of a cancelled order whose money is still settling cannot be paid or applied to now (409 `order_settling`)
		return rows.filter((r) => r.outstanding_paise > 0 && !r.settling).map(openBillOfReceivable);
	}
	const rows = await readAll(
		(cursor) =>
			api.get('/v1/purchase/payables', PurchasePayablePage, {
				query: { supplier_id: partyId, ...cursorQuery({ cursor, page_size: MAX_PAGE_SIZE }) },
				signal
			}),
		signal
	);
	return rows.filter(isPayable).map(openBillOfPayable);
}

/**
 * Set a source's credit against bills (`purchase.payments.record` / `orders.payments.record`): one write, applied whole or
 * refused whole. Go answers the source as its GET (a payment, an opening payable or a debit note: its kind is the
 * caller's), which the caller re-reads through the side's keys; `commandId` makes a resend record it once.
 */
export const applyCredit = (
	side: CreditSide,
	req: ApplyCreditBody,
	commandId: string
): Promise<void> =>
	whileInProgress(() =>
		api.post(`${CREDIT_SIDES[side].base}/credit-applications`, req, {
			headers: commandHeader(commandId)
		})
	);

/** Undo one application by a reversing entry (the reason is audited). Answers the source, re-read by the caller. */
export const reverseApplication = (
	side: CreditSide,
	id: string,
	reason: string,
	commandId: string
): Promise<void> =>
	whileInProgress(() =>
		api.post(
			`${CREDIT_SIDES[side].base}/credit-applications/${seg(id)}/reversals`,
			{ reason },
			{ headers: commandHeader(commandId) }
		)
	);

/** Applications and their reversals of one party, source or target, newest first (keyset). */
export async function listApplications(
	side: CreditSide,
	filter: ApplicationFilter,
	page: { cursor?: string },
	signal?: AbortSignal
): Promise<Page<CreditApplication>> {
	const body = await api.get(
		`${CREDIT_SIDES[side].base}/credit-applications`,
		creditApplicationPageSchemas[side],
		{ query: { ...filter, ...cursorQuery(page) }, signal }
	);
	const envelope: { items: CreditApplication[]; has_more: boolean; next_cursor?: string } = body;
	return toPage(envelope, 'items');
}

/** What a party has to its credit and has not applied, one row per credit, oldest first. */
export const getPartyCredits = (
	side: CreditSide,
	partyId: string,
	signal?: AbortSignal
): Promise<PartyCredits> =>
	api.get(
		`${CREDIT_SIDES[side].base}/${CREDIT_SIDES[side].party}s/${seg(partyId)}/credits`,
		partyCreditsSchemas[side],
		{ signal }
	);

/** What applying an import's credits oldest first would do for every party: nothing is written. 404 `import_not_found`. */
export const previewImportCredits = (
	side: CreditSide,
	importId: string,
	signal?: AbortSignal
): Promise<ImportCreditPreview> =>
	api.get(
		`${CREDIT_SIDES[side].base}/imports/${seg(importId)}/credit-application-proposals`,
		importCreditPreviewSchema,
		{ signal }
	);

/**
 * Apply the preview's credits (`fingerprint` is the preview's): each party in its own transaction. One confirm stops
 * starting parties after about six seconds and answers `next_fingerprint` for the rest; every confirm, the follow-ups
 * included, is its own command (`commandId`).
 */
export const applyImportCredits = (
	side: CreditSide,
	importId: string,
	fingerprint: string,
	commandId: string
): Promise<ApplyImportCreditsResponse> =>
	whileInProgress(() =>
		api.postJson(
			`${CREDIT_SIDES[side].base}/imports/${seg(importId)}/credit-applications`,
			{ fingerprint },
			applyImportCreditsSchema,
			{ headers: commandHeader(commandId), resendSafe: true }
		)
	);

/**
 * Money on a receipt's account paid back (`orders.payments.record`): 201 `{ id, number }` (RFD-0001). A refund is never
 * edited, a wrong one is undone (`undoRefund`). `commandId` makes a resend of the same submit pay it back once.
 */
export const refundAdvance = (
	receiptId: string,
	req: RefundAdvanceBody,
	commandId: string
): Promise<CreatedNumber> =>
	whileInProgress(() =>
		api.postJson(`/v1/orders/receipts/${seg(receiptId)}/refunds`, req, createdNumberSchema, {
			headers: commandHeader(commandId)
		})
	);

/** An order's money paid back (kind refund): 201 the payment, or 204 for a caller who may not read it. */
export const refundOrder = (
	orderId: string,
	req: RefundOrderBody,
	commandId: string
): Promise<{ payment_id: string } | null> =>
	whileInProgress(() =>
		api.postResource(`/v1/orders/orders/${seg(orderId)}/payments`, req, orderRefundSchema, {
			headers: commandHeader(commandId)
		})
	);

/** Undo an advance refund by a reversing row (the reason is audited): the refund's receipt, or 204. */
export const undoRefund = (refundId: string, reason: string, commandId: string) =>
	whileInProgress(() =>
		api.postResource(
			`/v1/orders/advance-refunds/${seg(refundId)}/reversals`,
			{ reason },
			receiptSchema,
			{ headers: commandHeader(commandId) }
		)
	);

// ── Receipts: the list, one record, cancelling, and the steps that wait for an event ──

/** One page of receipts in the sort asked; the page carries the sort Go applied (`meta.sort`). */
export async function listReceipts(
	params: ReceiptsParams & CursorParams,
	signal?: AbortSignal
): Promise<Page<ReceiptRow, ReceiptsMeta>> {
	const { cursor, page_size, ...filters } = params;
	const body = await api.get('/v1/orders/receipts', listReceiptsSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage<'items', ReceiptRow, ReceiptsMeta>(body, 'items'), meta: { sort: body.sort } };
}

/** A receipt outside the caller's lead scope is 404 `receipt_not_found`, exactly as one that does not exist. */
export const getReceipt = (id: string, signal?: AbortSignal): Promise<Receipt> =>
	api.get(`/v1/orders/receipts/${seg(id)}`, receiptSchema, { signal });

/**
 * Cancel a receipt entered by mistake: it keeps its number, its bills owe again, and the order it was the token of does
 * what `order` says (Go offers the choices in the receipt's `cancel`). The receipt, or 204 to a caller who may not read it.
 */
export const cancelReceipt = (
	id: string,
	body: CancelReceiptBody,
	commandId: string
): Promise<Receipt | null> =>
	whileInProgress(() =>
		api.postResource(`/v1/orders/receipts/${seg(id)}/cancellations`, body, receiptSchema, {
			headers: commandHeader(commandId)
		})
	);

/** Try again a stalled token: the receipt asks its order (or the invoice's money step) again. 409 `not_pending` is done. */
export const retryReceipt = (id: string, commandId: string): Promise<Receipt | null> =>
	orAlreadyDone(() =>
		whileInProgress(() =>
			api.postResource(`/v1/orders/receipts/${seg(id)}/retry`, {}, receiptSchema, {
				headers: commandHeader(commandId)
			})
		)
	);

/** Try again a receipt cancel whose order step has not answered. 409 `not_pending` is done. */
export const retryReceiptCancellation = (id: string, commandId: string): Promise<Receipt | null> =>
	orAlreadyDone(() =>
		whileInProgress(() =>
			api.postResource(`/v1/orders/receipts/${seg(id)}/cancellations/retry`, {}, receiptSchema, {
				headers: commandHeader(commandId)
			})
		)
	);

/** Dismiss a failed order step of a receipt cancel (who, when and why are kept). 422 `errors.reason`; 409 `not_pending` is done. */
export const dismissOrderEffect = (
	id: string,
	reason: string,
	commandId: string
): Promise<Receipt | null> =>
	orAlreadyDone(() =>
		whileInProgress(() =>
			api.postResource(
				`/v1/orders/receipts/${seg(id)}/effect-dismissals`,
				{ reason },
				receiptSchema,
				{
					headers: commandHeader(commandId)
				}
			)
		)
	);

// ── Lists as files (ADR 0094): the list's own filters and the format; Go ignores the sort. ──

export const exportReceipts = (filters: object, format: ExportFormat) =>
	requestExport('/v1/orders/receipts/export', { ...filters, format });
