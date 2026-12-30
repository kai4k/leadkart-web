/**
 * TanStack Query hooks for the Invoices screens. Invoices are the orders module's own records (`queryRoots.orders`), so
 * a write that touches them invalidates the same root the order lists live under; the key paths here are their own, so
 * an invoice list never collides with an order list or an order's own invoice.
 */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { InvoiceRow, ListInvoicesParams } from './schemas';

const root = queryRoots.orders;

const invoiceKeys = {
	all: root,
	lists: () => [...root, 'invoice-list'] as const,
	list: (p: ListInvoicesParams) => [...invoiceKeys.lists(), p] as const,
	// not `[...root, 'invoice', id]`: that is an ORDER's invoice (the orders feature reads it by order id)
	invoices: () => [...root, 'issued-invoice'] as const,
	invoice: (id: string) => [...invoiceKeys.invoices(), id] as const
};

/** The list's key and page read (the list, and the first screen a load reads). */
export const invoicesListRead = (params: ListInvoicesParams, via?: LoadTransport) => ({
	queryKey: invoiceKeys.list(params),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listInvoices({ ...params, cursor }, signal, via)
});

/** `enabled` holds the request back while another view of the app is the open one. */
export function invoicesList(
	getParams: () => ListInvoicesParams,
	enabled: () => boolean = () => true
): InfiniteList<InvoiceRow, { sort?: string }> {
	return createInfiniteList<InvoiceRow, { sort?: string }>({
		read: () => invoicesListRead(getParams()),
		enabled
	});
}

/** One invoice; `enabled` with an empty id keeps it from asking for nothing. */
export function invoiceQuery(getId: () => string, enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: invoiceKeys.invoice(getId()),
		queryFn: ({ signal }) => api.getInvoice(getId(), signal),
		enabled: enabled() && Boolean(getId())
	}));
}

export { exportInvoices } from './api';
