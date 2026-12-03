/**
 * Orders feature barrel: what other features use from Orders. The app itself (orders and quotations, list + record) is
 * `app.ts` (its own pages); everything else is imported by its path.
 */
/** The customer's credit account is Go's orders module: the Payments app and the quotation form both read it. */
export { customerAccountQuery, customerAccountsList, setCustomerAccountMutation } from './queries';
export type { CustomerAccountRow } from './schemas';
export { CREDIT_STATE_LABEL } from './credit-copy';
/** The Payments app records a payment on an invoice's order with the same dialog the order detail uses. */
export { default as PaymentDialog } from './components/PaymentDialog.svelte';
