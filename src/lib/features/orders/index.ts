/**
 * Orders feature barrel: what other features use from Orders. The app itself (orders and quotations, list + record) is
 * `orders-screens.ts` (its own pages); everything else is imported by its path.
 */
/** The customer's credit account is Go's orders module: the Payments app and the quotation form both read it. */
export {
	customerAccountQuery,
	customerAccountsList,
	exportCustomerAccounts,
	setCustomerAccountMutation
} from './queries';
/** A consignment note asks whether its order is invoiced; a failed one takes its goods back with a credit note. */
export { creditNotesQuery, invoiceQuery, orderQuery } from './queries';
export const loadCreditNoteSheet = () => import('./components/CreditNoteSheet.svelte');
export const loadCreditNoteRestock = () => import('./components/CreditNoteRestock.svelte');
export const loadCreditNoteReversal = () => import('./components/CreditNoteReversal.svelte');
export type { CustomerAccountRow } from './schemas';
export { CREDIT_STATE_LABEL } from './credit-copy';
/** The Payments app records a payment on an invoice's order with the same dialog the order detail uses. */

/** The Invoices screen is a view of the Orders app, and shows an invoice's lines and tax as the order does. */
export { orderSectionViews } from './section-views';
export {
	LINE_TABLE_COLUMNS,
	lineTableFooter,
	lineTableRows,
	placeOfSupplyText,
	TAX_SUMMARY_COLUMNS,
	taxSummaryRows
} from './view-models';
