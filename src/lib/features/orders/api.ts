/**
 * Gateway for orders and quotations (`/v1/orders/orders`, `/v1/orders/quotations`). Components never call it: they go
 * through `queries.ts`. Every answer is parsed against Go's generated contract.
 *
 * A write answers the record exactly as `GET` would (200), or `204` when the caller may write but not read it
 * (ADR 0074): those return `T | null`. A create answers `{ id }` (201). An order or quotation outside the caller's
 * lead scope is 404 on reads AND writes (ADR 0075/0076), before any 409 or 422.
 */
import { z } from 'zod';
import { api } from '#lib/api/client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import { ListProductsResponse } from '#lib/api/generated/index.ts';
import {
	invoiceOrderResponseSchema,
	invoiceSchema,
	listCreditNotesSchema,
	listOrdersResponseSchema,
	listPaymentsSchema,
	listQuotationsResponseSchema,
	mintCreditNoteResponseSchema,
	orderSchema,
	quotationSchema,
	recordPaymentResponseSchema,
	type CreditNote,
	type Invoice,
	type LineItem,
	type ListOrdersParams,
	type ListQuotationsParams,
	type OrderDto,
	type Payment,
	type QuotationDto
} from './schemas';

// ── Lists (keyset, newest first) ────────────────────────────────────

export async function listOrders(
	params: ListOrdersParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<OrderDto>> {
	const { cursor, page_size, ...filters } = params;
	return toPage(
		await api.get('/v1/orders/orders', listOrdersResponseSchema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal
		}),
		'items'
	);
}

export async function listQuotations(
	params: ListQuotationsParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<QuotationDto>> {
	const { cursor, page_size, ...filters } = params;
	return toPage(
		await api.get('/v1/orders/quotations', listQuotationsResponseSchema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal
		}),
		'items'
	);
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

/** TODO(go-contract: LB-9): Go mints credit notes but has no list of them. */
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

/** A quote on a lead in the caller's scope (404 `lead_not_found` outside it). 201 `{ quotation_id }`. */
export function createQuotation(req: {
	customer_lead_id: string;
	items: LineItem[];
	note?: string;
}): Promise<{ quotation_id: string }> {
	return api.postJson('/v1/orders/quotations', req, z.object({ quotation_id: z.string() }));
}

/** A new revision of a draft quote. */
export function reviseQuotation(
	id: string,
	req: { items: LineItem[]; note?: string }
): Promise<QuotationDto | null> {
	return api.postResource(`/v1/orders/quotations/${seg(id)}/revise`, req, quotationSchema);
}

/** Approving a quote makes the order: the answer is the new order's id. */
export function approveQuotation(id: string): Promise<{ order_id: string }> {
	return api.postJson(
		`/v1/orders/quotations/${seg(id)}/approve`,
		{},
		z.object({ order_id: z.string() })
	);
}

export function rejectQuotation(id: string, reason: string): Promise<QuotationDto | null> {
	return api.postResource(`/v1/orders/quotations/${seg(id)}/reject`, { reason }, quotationSchema);
}

// ── Order writes (each answers the order, or null on a 204) ─────────

export const recordTokenPayment = (
	id: string,
	req: {
		method: Payment['method'];
		amount_paise: number;
		external_reference?: string;
		notes?: string;
	}
): Promise<OrderDto | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/token-payment`, req, orderSchema);

export const confirmOrder = (id: string): Promise<OrderDto | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/confirm`, {}, orderSchema);

export const packOrder = (
	id: string,
	req: {
		carrier_name: string;
		box_count: number;
		weight_grams: number;
		expected_delivery_at?: string;
	}
): Promise<OrderDto | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/pack`, req, orderSchema);

export const cancelOrder = (id: string, reason: string): Promise<OrderDto | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/cancel`, { reason }, orderSchema);

export const completeOrder = (id: string): Promise<OrderDto | null> =>
	api.postResource(`/v1/orders/orders/${seg(id)}/complete`, {}, orderSchema);

// ── Writes with their own answers ───────────────────────────────────

/** Issue the invoice: `{ invoice_id, number_display }`. */
export const generateInvoice = (id: string) =>
	api.postJson(`/v1/orders/orders/${seg(id)}/invoice`, {}, invoiceOrderResponseSchema);

/** The balance (`full`) or a refund; a token goes through `recordTokenPayment` (422 `token_payment_route_required`). */
export const recordPayment = (
	id: string,
	req: {
		kind: 'full' | 'refund';
		method: Payment['method'];
		amount_paise: number;
		external_reference?: string;
		notes?: string;
	}
) => api.postJson(`/v1/orders/orders/${seg(id)}/payments`, req, recordPaymentResponseSchema);

/** The credit notes on an invoice may not add up to more than its total (422). */
export const mintCreditNote = (id: string, req: { reason: string; amount_paise: number }) =>
	api.postJson(`/v1/orders/orders/${seg(id)}/credit-notes`, req, mintCreditNoteResponseSchema);

// ── Lookups the quote form needs ────────────────────────────────────

/** The products a quote line can name (`GET /inventory/products?search=`, active ones). */
export async function searchProducts(
	search: string,
	signal?: AbortSignal
): Promise<z.output<typeof ListProductsResponse>['items']> {
	return (
		await api.get('/v1/inventory/products', ListProductsResponse, {
			query: { search, page_size: 20 },
			signal
		})
	).items;
}
export type ProductHit = Awaited<ReturnType<typeof searchProducts>>[number];
