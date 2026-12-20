/**
 * Invoices as Go sends them (`GET /orders/invoices`, its list and one invoice): the generated contract, re-exported
 * here so the feature's view-models and config import its types from their own folder (a view-model may not read
 * `#lib/api`). Invoices are the ORDERS module's resource in Go: an invoice is made by invoicing an order, so this
 * feature has no create form.
 */
import type { z } from 'zod';
import {
	InvoiceDto as GoInvoice,
	type InvoiceRowDto as GoInvoiceRow,
	ListInvoicesResponse as GoListInvoicesResponse
} from '#lib/api/generated/contract/orders.ts';

/** One row of the Invoices list: the buyer, the taxable value and the heads, what is due, and its status. */
export type InvoiceRow = z.output<typeof GoInvoiceRow>;

export const listInvoicesResponseSchema = GoListInvoicesResponse;

/** One invoice as its own screen reads it (the order's invoice, in full). */
export const invoiceSchema = GoInvoice;
export type Invoice = z.output<typeof invoiceSchema>;

/** Go's status of an invoice row: what the money is doing, as Go worked it out from the due date. */
type InvoiceStatusWire = z.output<typeof GoInvoiceRow.shape.status>;

/** Go's longest invoice number in the list's `number`, and the sort its cursor belongs to. */
export const INVOICE_NUMBER_MAX = 20;
type InvoiceSortWire = z.output<typeof GoListInvoicesResponse.shape.sort>;

/**
 * What the Invoices list sends: one search box with two shapes (`number`, or `customer` from three characters — Go
 * refuses the two together), the issue-day range, and the status. No page filters, no member filters, no amounts.
 */
export interface ListInvoicesParams {
	/** The invoice number, up to `INVOICE_NUMBER_MAX` characters (1..20: Go 400s a longer one). */
	number?: string;
	/** The customer's name STARTS WITH this (3 to 100 characters, `CUSTOMER_SEARCH_MIN`). */
	customer?: string;
	issued_from?: string;
	issued_to?: string;
	status?: InvoiceStatusWire;
	sort?: InvoiceSortWire;
}

/**
 * Go's customer search starts at three characters (LB-10), not the two of every other search box: the same rule the
 * orders module's own lists ask by, so it is read from there rather than written twice.
 */
export { CUSTOMER_SEARCH_MIN } from '#lib/features/orders/schemas.ts';
