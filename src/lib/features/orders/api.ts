/**
 * Gateway for orders and quotations (`/v1/orders/orders`, `/v1/orders/quotations`). Components never call it: they go
 * through `queries.ts`. Every answer is parsed against Go's generated contract.
 *
 * A write answers the record exactly as `GET` would (200), or `204` when the caller may write but not read it
 * (ADR 0074): those return `T | null`. A create answers `{ id }` (201). An order or quotation outside the caller's
 * lead scope is 404 on reads AND writes (ADR 0075/0076), before any 409 or 422.
 */
import type { z } from 'zod';
import { api } from '#lib/api/bff-client.ts';
import {
	cursorQuery,
	fetchAllPages,
	MAX_PAGE_SIZE,
	toPage,
	type CursorParams,
	type Page
} from '#lib/api/pagination.ts';
import { requestExport, type ExportFormat } from '#lib/api/export-jobs.ts';
import { whileInProgress } from '#lib/api/in-progress.ts';
import { orAlreadyDone } from '#lib/api/not-pending.ts';
import { commandHeader } from '#lib/api/command-header.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	approveQuotationResponseSchema,
	createdIdResponseSchema,
	createQuotationResponseSchema,
	customerAccountSchema,
	listCustomerAccountsSchema,
	listWriteOffsSchema,
	postWriteOffResponseSchema,
	recordPaymentResponseSchema,
	reverseCreditNoteResponseSchema,
	type PostWriteOffResult,
	type WriteOff,
	invoiceOrderResponseSchema,
	invoiceSchema,
	listCreditNotesSchema,
	listOrdersResponseSchema,
	listPaymentsSchema,
	listQuotationsResponseSchema,
	mintCreditNoteResponseSchema,
	orderSchema,
	quotationSchema,
	type CreateQuotationBody,
	type CreditNote,
	creditNoteDetailSchema,
	type CustomerAccountDto,
	type CustomerAccountRow,
	type Invoice,
	type ListOrdersParams,
	type ListCustomerAccountsParams,
	type ListQuotationsParams,
	type MintCreditNoteBody,
	type CancelOrderBody,
	type OrderDto,
	type PackOrderBody,
	type Payment,
	applicableSchemesSchema,
	pricingRulesSchema,
	type PricingRules,
	type QuotationDto,
	type ReviseQuotationBody,
	type SetCustomerAccountBody
} from './schemas';

type CreateQuotationResponse = z.output<typeof createQuotationResponseSchema>;
type ApproveQuotationResponse = z.output<typeof approveQuotationResponseSchema>;
type InvoiceOrderResponse = z.output<typeof invoiceOrderResponseSchema>;
type MintCreditNoteResponse = z.output<typeof mintCreditNoteResponseSchema>;

// ── Lists (keyset, newest first) ────────────────────────────────────

export async function listOrders(
	params: ListOrdersParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<OrderDto, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/orders/orders', listOrdersResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

export async function listQuotations(
	params: ListQuotationsParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<QuotationDto, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/orders/quotations', listQuotationsResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

// ── Reads ───────────────────────────────────────────────────────────

export const getOrder = (id: string, signal?: AbortSignal): Promise<OrderDto> =>
	api.get(`/v1/orders/orders/${seg(id)}`, orderSchema, { signal });

export const getQuotation = (id: string, signal?: AbortSignal): Promise<QuotationDto> =>
	api.get(`/v1/orders/quotations/${seg(id)}`, quotationSchema, { signal });

export async function listPayments(orderId: string, signal?: AbortSignal): Promise<Payment[]> {
	return (
		await api.get(`/v1/orders/orders/${seg(orderId)}/payments`, listPaymentsSchema, { signal })
	).payments;
}

/** An in-scope order with no invoice yet is 404 `invoice_not_found`; the screen reads that as "none yet". */
export const getInvoice = (orderId: string, signal?: AbortSignal): Promise<Invoice> =>
	api.get(`/v1/orders/orders/${seg(orderId)}/invoice`, invoiceSchema, { signal });

/** The credit notes minted against an order's invoice, oldest first (none before the invoice). */
export async function listCreditNotes(
	orderId: string,
	signal?: AbortSignal
): Promise<CreditNote[]> {
	return (
		await api.get(`/v1/orders/orders/${seg(orderId)}/credit-notes`, listCreditNotesSchema, {
			signal
		})
	).credit_notes;
}

// ── Quotation writes ────────────────────────────────────────────────

/**
 * The customers in the caller's lead scope who owe on an open invoice or whose account was set, longest overdue first
 * (a keyset page). The credit state and the unbilled exposure are on the single read below.
 */
export async function listCustomerAccounts(
	params: ListCustomerAccountsParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<CustomerAccountRow, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/orders/customer-accounts', listCustomerAccountsSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

/** A customer in scope with no account yet answers every default at version 0; out of scope is 404. */
export const getCustomerAccount = (
	leadId: string,
	signal?: AbortSignal
): Promise<CustomerAccountDto> =>
	api.get(`/v1/orders/customer-accounts/${seg(leadId)}`, customerAccountSchema, { signal });

/** Replaces the whole setting against the version read (409 `version_conflict`); answers the account or null on a 204. */
export const setCustomerAccount = (
	leadId: string,
	req: SetCustomerAccountBody
): Promise<CustomerAccountDto | null> =>
	api.putResource(`/v1/orders/customer-accounts/${seg(leadId)}`, req, customerAccountSchema);

/** A quote on a lead in the caller's scope (404 `lead_not_found` outside it). 201 `{ quotation_id }`. */
export function createQuotation(req: CreateQuotationBody): Promise<CreateQuotationResponse> {
	return api.postJson('/v1/orders/quotations', req, createQuotationResponseSchema);
}

/** A new revision of a draft quote. */
export function reviseQuotation(
	id: string,
	req: ReviseQuotationBody
): Promise<QuotationDto | null> {
	return api.postResource(`/v1/orders/quotations/${seg(id)}/revise`, req, quotationSchema);
}

/** Approving a quote makes the order: the answer is the new order's id. */
export function approveQuotation(id: string): Promise<ApproveQuotationResponse> {
	return api.postJson(
		`/v1/orders/quotations/${seg(id)}/approve`,
		{},
		approveQuotationResponseSchema
	);
}

export function rejectQuotation(id: string, reason: string): Promise<QuotationDto | null> {
	return api.postResource(`/v1/orders/quotations/${seg(id)}/reject`, { reason }, quotationSchema);
}

// ── Order writes (each answers the order, or null on a 204) ─────────

/**
 * Confirms the order. A customer on credit hold stops it (409 `credit_hold`); a person who holds
 * `orders.credit.override` sends the reason they confirm anyway under, and `credit_terms_days` asks for terms.
 */
export const confirmOrder = (
	id: string,
	req: { credit_override_reason?: string; credit_terms_days?: number },
	commandId: string
): Promise<OrderDto | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/confirm`, req, orderSchema, {
		headers: commandHeader(commandId)
	});

export const packOrder = (
	id: string,
	req: PackOrderBody,
	commandId: string
): Promise<OrderDto | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/pack`, req, orderSchema, {
		headers: commandHeader(commandId)
	});

/** Cancel an order; the money it holds is kept or refunded as chosen (`held_money`), once per command id. */
export const cancelOrder = (
	id: string,
	body: CancelOrderBody,
	commandId: string
): Promise<OrderDto | null> =>
	whileInProgress(() =>
		api.postResource(`/v1/orders/orders/${seg(id)}/cancel`, body, orderSchema, {
			headers: commandHeader(commandId)
		})
	);

export const completeOrder = (id: string): Promise<OrderDto | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/complete`, {}, orderSchema);

// ── Writes on the order's own records (each answers its envelope, or null on a 204) ──
// Go answers these to a caller who sees the order, else 204 once the write committed (`answerOrderChildWrite`):
// a 204 is a success, never a failure a person retries into a second payment.

/** Issue the invoice: `{ invoice_id, number_display }`. */
export const generateInvoice = (
	id: string,
	commandId: string
): Promise<InvoiceOrderResponse | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/invoice`, {}, invoiceOrderResponseSchema, {
		headers: commandHeader(commandId)
	});

/** The credit notes on an invoice may not add up to more than its total (422). */
export const mintCreditNote = (
	id: string,
	req: MintCreditNoteBody,
	commandId: string
): Promise<MintCreditNoteResponse | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/credit-notes`, req, mintCreditNoteResponseSchema, {
		headers: commandHeader(commandId)
	});

// ── Discount approvals and write-offs ───────────────────────────────

/**
 * Ask someone above you to approve the quotation's current discount (above your own limit): 201 `{ id }`. 409
 * `within_limit` (nothing to ask), `approval_pending`, `already_approved`.
 */
export const requestDiscountApproval = (
	quotationId: string,
	reason: string
): Promise<z.output<typeof createdIdResponseSchema>> =>
	api.postJson(
		`/v1/orders/quotations/${seg(quotationId)}/discount-approvals`,
		{ reason },
		createdIdResponseSchema
	);

/**
 * Write off part or all of an order's unpaid balance: it posts at once within your own limit, else it goes to someone
 * whose limit covers it (`status: pending_approval`). 204 when the caller may not read the order.
 */
export const postWriteOff = (
	orderId: string,
	req: { amount_paise: number; reason: string },
	commandId: string
): Promise<PostWriteOffResult | null> =>
	api.postResource(
		`/v1/orders/orders/${seg(orderId)}/write-offs`,
		req,
		postWriteOffResponseSchema,
		{ headers: commandHeader(commandId) }
	);

/** Take back a write-off posted by mistake: Go adds a reversing voucher; the invoice owes the amount again. */
export const reverseWriteOff = (
	orderId: string,
	writeOffId: string,
	req: { reason: string },
	commandId: string
) =>
	api.postResource(
		`/v1/orders/orders/${seg(orderId)}/write-offs/${seg(writeOffId)}/reversals`,
		req,
		createdIdResponseSchema,
		{ headers: commandHeader(commandId) }
	);

/** Take back a refund recorded by mistake: Go adds a reversing payment row. */
export const reverseRefund = (
	orderId: string,
	paymentId: string,
	req: { reason: string },
	commandId: string
) =>
	api.postResource(
		`/v1/orders/orders/${seg(orderId)}/payments/${seg(paymentId)}/reversals`,
		req,
		recordPaymentResponseSchema,
		{ headers: commandHeader(commandId) }
	);

/**
 * The caller's own pricing rules for the quote editor: their discount limit, the company's discount switch and cap,
 * and whether a typed rate is taken from them. Needs `orders.quotations.manage`.
 */
export function getPricingRules(signal?: AbortSignal): Promise<PricingRules> {
	return api.get('/v1/orders/quotations/pricing-rules', pricingRulesSchema, { signal });
}

/** The schemes the customer may take on these products today. */
export const listApplicableSchemes = (
	customerLeadId: string,
	productIds: readonly string[],
	signal?: AbortSignal
) =>
	api.get('/v1/orders/applicable-schemes', applicableSchemesSchema, {
		query: { customer_lead_id: customerLeadId, product_ids: productIds.join(',') },
		signal
	});

/**
 * The write-offs of an order, oldest first: every keyset page, followed through `has_more` (APR-M11). An invoice
 * carries few (Go caps them), but the web relies on no private limit of Go's: it reads until Go says there is no more.
 */
export async function listWriteOffs(orderId: string, signal?: AbortSignal): Promise<WriteOff[]> {
	const all = await fetchAllPages(
		(cursor) =>
			api.get(`/v1/orders/orders/${seg(orderId)}/write-offs`, listWriteOffsSchema, {
				query: cursorQuery({ cursor, page_size: MAX_PAGE_SIZE }),
				signal
			}),
		{ signal }
	);
	return all.items;
}

// ── Try again of a step that waits for an event (the order answers; 409 `not_pending` is done) ──

/** The cancelled order's money settlement, sent again (`orders.orders.manage`). */
export const retryOrderCancellation = (id: string, commandId: string): Promise<OrderDto | null> =>
	orAlreadyDone(() =>
		whileInProgress(() =>
			api.postResource(`/v1/orders/orders/${seg(id)}/cancellations/retry`, {}, orderSchema, {
				headers: commandHeader(commandId)
			})
		)
	);

/** The stock release of an order sent back to quotation, asked of Inventory again (`orders.orders.manage`). */
export const retryStockRelease = (id: string, commandId: string): Promise<OrderDto | null> =>
	orAlreadyDone(() =>
		whileInProgress(() =>
			api.postResource(`/v1/orders/orders/${seg(id)}/stock-releases/retry`, {}, orderSchema, {
				headers: commandHeader(commandId)
			})
		)
	);

/** The goods a credit note takes back, asked of Inventory again (`orders.orders.manage`). */
export const retryRestock = (creditNoteId: string, commandId: string) =>
	orAlreadyDone(() =>
		whileInProgress(() =>
			api.postResource(
				`/v1/orders/credit-notes/${seg(creditNoteId)}/restocks/retry`,
				{},
				creditNoteDetailSchema,
				{ headers: commandHeader(commandId) }
			)
		)
	);

/** Take back a credit note with a customer debit note; returned goods leave stock first (Go then answers `waiting`). */
export const reverseCreditNote = (
	creditNoteId: string,
	req: { reason: string },
	commandId: string
) =>
	api.postResource(
		`/v1/orders/credit-notes/${seg(creditNoteId)}/reversals`,
		req,
		reverseCreditNoteResponseSchema,
		{ headers: commandHeader(commandId) }
	);

/** A short (or stalled) order's stock, asked of Inventory again (`orders.orders.manage`). */
export const retryStockReservation = (id: string, commandId: string): Promise<OrderDto | null> =>
	whileInProgress(() =>
		api.postResource(`/v1/orders/orders/${seg(id)}/stock-reservations`, {}, orderSchema, {
			headers: commandHeader(commandId)
		})
	);

// ── Exports (W1): the list's filters and sort, as a file ────────────

export const exportOrders = (params: ListOrdersParams, format: ExportFormat) =>
	requestExport('/v1/orders/orders/export', { ...params, format });

export const exportCustomerAccounts = (params: ListCustomerAccountsParams, format: ExportFormat) =>
	requestExport('/v1/orders/customer-accounts/export', { ...params, format });

// ── Lists as files (ADR 0094): the list's own filters and the format; Go ignores the sort. ──

export const exportQuotations = (filters: object, format: ExportFormat) =>
	requestExport('/v1/orders/quotations/export', { ...filters, format });
