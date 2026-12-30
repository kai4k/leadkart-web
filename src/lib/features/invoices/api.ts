/**
 * Gateway for invoices (`/v1/orders/invoices`): Go's list of every invoice the company has issued, and one invoice in
 * full. Components never call it: they go through `queries.ts`. Every answer is parsed against Go's generated contract.
 *
 * The list is keyset (BFF 5bs): the cursor belongs to the sort it was made with, so the sort read back from Go is kept
 * beside the page. An invoice outside the caller's lead scope is 404, and a write of the ORDERS module's own
 * (invoicing an order, a credit note) is not this feature's.
 */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { requestExport, type ExportFormat } from '#lib/api/export-jobs.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	invoiceSchema,
	listInvoicesResponseSchema,
	type Invoice,
	type InvoiceRow,
	type ListInvoicesParams
} from './schemas';

/** `GET /orders/invoices`: newest issued first unless the sort says otherwise. */
export async function listInvoices(
	params: ListInvoicesParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<InvoiceRow, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/orders/invoices', listInvoicesResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal,
		via
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

/** `GET /orders/invoices/{id}`: the invoice as its own screen reads it. */
export const getInvoice = (id: string, signal?: AbortSignal): Promise<Invoice> =>
	api.get(`/v1/orders/invoices/${seg(id)}`, invoiceSchema, { signal });

/** The list's filters and sort, as a file (W1 exports). */
export const exportInvoices = (params: ListInvoicesParams, format: ExportFormat) =>
	requestExport('/v1/orders/invoices/export', { ...params, format });
