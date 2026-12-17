/**
 * Gateway of the credit feature: money received from a customer and set against what they owe, and the bills a credit
 * can be set against. Components never call it: they go through `queries.ts`. Every answer is parsed against Go's
 * generated contract.
 */
import type { z } from 'zod';
import { api } from '#lib/api/client.ts';
import { NetworkError } from '#lib/api/errors.ts';
import { ListReceivablesResponse } from '#lib/api/generated/contract/orders.ts';
import { PurchasePayablePage } from '#lib/api/generated/contract/purchase.ts';
import { cursorQuery, fetchAllPages, MAX_PAGE_SIZE, toPage } from '#lib/api/pagination.ts';
import { createdNumberSchema, type CreatedNumber, type RecordReceiptBody } from './schemas';
import type { CreditSide } from './sides';
import type { OpenBill } from '#lib/utils/settle.ts';

/** The header Go answers a repeated money command from (`utils/command-id.ts`). */
const commandHeader = (commandId: string) => ({ 'X-Command-Id': commandId });

/**
 * Money received from a customer (`orders.payments.record`): 201 `{ id, number }`. With `order_id` it is the token of
 * an order waiting for one, saved whole and pending (the order takes it by event); `applications` set it against the
 * customer's invoices and opening bills as it is entered, what is not applied stays on their account. `commandId`
 * makes a resend of the same submit record it once.
 */
export const recordReceipt = (req: RecordReceiptBody, commandId: string): Promise<CreatedNumber> =>
	api.postJson('/v1/orders/receipts', req, createdNumberSchema, {
		headers: commandHeader(commandId)
	});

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
		return rows.filter((r) => r.outstanding_paise > 0).map(openBillOfReceivable);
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
