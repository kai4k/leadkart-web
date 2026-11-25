/**
 * Gateway for CRM orders (see
 * `docs/superpowers/specs/2026-05-23-crm-modules-contracts.md` Module 2).
 *
 * All responses are Zod-parsed at the boundary via `parseResponse`.
 * Components NEVER call `fetch` directly — they call into this module
 * (CLAUDE.md rule 6). State transitions are surfaced as one named
 * function per backend endpoint so callers compose intent, not URLs.
 */
import { seg } from '#lib/utils/path-segment.ts';
import { api, apiLegacy, parseResponse } from '#lib/api/client.ts';
import { cursorQuery, type CursorParams } from '#lib/api/pagination.ts';
import {
	bulkOrderActionResultSchema,
	cancelOrderRequestSchema,
	creditNoteDtoSchema,
	invoiceDtoSchema,
	listCreditNotesResponseSchema,
	listOrdersResponseSchema,
	listPaymentsResponseSchema,
	listQuotationsResponseSchema,
	listRevisionsResponseSchema,
	orderDtoSchema,
	paymentDtoSchema,
	type ApproveQuotationRequest,
	type BulkOrderActionRequest,
	type BulkOrderActionResult,
	type CancelOrderRequest,
	type CreateQuotationRequest,
	type CreditNoteDto,
	type DispatchRequest,
	type InvoiceDto,
	type ListCreditNotesResponse,
	type ListOrdersResponse,
	type ListPaymentsResponse,
	type ListQuotationsResponse,
	type ListRevisionsResponse,
	type MarkDeliveredRequest,
	type MarkPackedRequest,
	type OrderDto,
	type OrderState,
	type PaymentDto,
	type QuotationState,
	type RecordPaymentRequest,
	type ReviseQuotationRequest,
	type UpdateOrderRequest
} from './schemas';

// ── List ─────────────────────────────────────────────────────────────

/** What Go filters both lists by (always newest first; no search, no sort, no totals). Dates are `YYYY-MM-DD`. */
interface ListFilters extends CursorParams {
	customer_lead_id?: string;
	placed_from?: string;
	placed_to?: string;
}
export interface ListOrdersParams extends ListFilters {
	status?: OrderState;
}
export interface ListQuotationsParams extends ListFilters {
	status?: QuotationState;
}

export function listOrders(
	params: ListOrdersParams = {},
	signal?: AbortSignal
): Promise<ListOrdersResponse> {
	return api.get('/v1/orders/orders', listOrdersResponseSchema, {
		query: { ...params, ...cursorQuery(params) },
		signal
	});
}

export function listQuotations(
	params: ListQuotationsParams = {},
	signal?: AbortSignal
): Promise<ListQuotationsResponse> {
	return api.get('/v1/orders/quotations', listQuotationsResponseSchema, {
		query: { ...params, ...cursorQuery(params) },
		signal
	});
}

// ── Detail + sub-resources ───────────────────────────────────────────

export async function getOrder(id: string): Promise<OrderDto> {
	const raw = await apiLegacy.get<unknown>(`/v1/orders/${seg(id)}`);
	return parseResponse(orderDtoSchema, raw);
}

export async function getOrderRevisions(id: string): Promise<ListRevisionsResponse> {
	const raw = await apiLegacy.get<unknown>(`/v1/orders/${seg(id)}/revisions`);
	return parseResponse(listRevisionsResponseSchema, raw);
}

export async function getOrderPayments(id: string): Promise<ListPaymentsResponse> {
	const raw = await apiLegacy.get<unknown>(`/v1/orders/${seg(id)}/payments`);
	return parseResponse(listPaymentsResponseSchema, raw);
}

export async function getOrderInvoice(id: string): Promise<InvoiceDto | null> {
	const raw = await apiLegacy.get<unknown>(`/v1/orders/${seg(id)}/invoice`);
	if (raw == null) return null;
	return parseResponse(invoiceDtoSchema, raw);
}

export async function getOrderCreditNotes(id: string): Promise<ListCreditNotesResponse> {
	const raw = await apiLegacy.get<unknown>(`/v1/orders/${seg(id)}/credit-notes`);
	return parseResponse(listCreditNotesResponseSchema, raw);
}

// ── CRUD ─────────────────────────────────────────────────────────────

export async function createQuotation(req: CreateQuotationRequest): Promise<OrderDto> {
	const raw = await apiLegacy.post<unknown>('/v1/orders', req);
	return parseResponse(orderDtoSchema, raw);
}

export async function updateOrder(id: string, req: UpdateOrderRequest): Promise<OrderDto> {
	const raw = await apiLegacy.patch<unknown>(`/v1/orders/${seg(id)}`, req);
	return parseResponse(orderDtoSchema, raw);
}

export async function deleteOrder(id: string): Promise<OrderDto> {
	const raw = await apiLegacy.delete<unknown>(`/v1/orders/${seg(id)}`);
	return parseResponse(orderDtoSchema, raw);
}

// ── State transitions (one POST per transition) ──────────────────────

export async function reviseQuotation(id: string, req: ReviseQuotationRequest): Promise<OrderDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/revise`, req);
	return parseResponse(orderDtoSchema, raw);
}

export async function approveQuotation(
	id: string,
	req: ApproveQuotationRequest = {}
): Promise<OrderDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/approve-quotation`, req);
	return parseResponse(orderDtoSchema, raw);
}

export async function recordPayment(id: string, req: RecordPaymentRequest): Promise<PaymentDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/payments`, req);
	return parseResponse(paymentDtoSchema, raw);
}

export async function confirmOrder(id: string): Promise<OrderDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/confirm`, {});
	return parseResponse(orderDtoSchema, raw);
}

export async function markPacked(id: string, req: MarkPackedRequest): Promise<OrderDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/mark-packed`, req);
	return parseResponse(orderDtoSchema, raw);
}

export async function generateInvoice(id: string): Promise<OrderDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/generate-invoice`, {});
	return parseResponse(orderDtoSchema, raw);
}

export async function dispatchOrder(id: string, req: DispatchRequest = {}): Promise<OrderDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/dispatch`, req);
	return parseResponse(orderDtoSchema, raw);
}

export async function markDelivered(id: string, req: MarkDeliveredRequest = {}): Promise<OrderDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/mark-delivered`, req);
	return parseResponse(orderDtoSchema, raw);
}

export async function completeOrder(id: string): Promise<OrderDto> {
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/complete`, {});
	return parseResponse(orderDtoSchema, raw);
}

export async function cancelOrder(id: string, req: CancelOrderRequest): Promise<OrderDto> {
	cancelOrderRequestSchema.parse(req);
	const raw = await apiLegacy.post<unknown>(`/v1/orders/${seg(id)}/cancel`, req);
	return parseResponse(orderDtoSchema, raw);
}

// ── Bulk action ──────────────────────────────────────────────────────

export async function bulkOrderAction(req: BulkOrderActionRequest): Promise<BulkOrderActionResult> {
	const raw = await apiLegacy.post<unknown>('/v1/orders/bulk-action', req);
	return parseResponse(bulkOrderActionResultSchema, raw);
}

// ── Credit notes detail (per ID, used to refresh single CN cards) ────

export async function getCreditNote(id: string, creditNoteId: string): Promise<CreditNoteDto> {
	const raw = await apiLegacy.get<unknown>(
		`/v1/orders/${seg(id)}/credit-notes/${seg(creditNoteId)}`
	);
	return parseResponse(creditNoteDtoSchema, raw);
}
