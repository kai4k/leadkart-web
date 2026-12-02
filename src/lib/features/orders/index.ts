/**
 * Orders feature barrel: the Orders app (orders and quotations, list + record). Everything else is imported by its
 * path.
 */
export { orderStateLabel } from './view-models';
/** The Payments app names the orders a cheque pays (number and state) from the order itself. */
export { orderQuery } from './queries';
/** The customer's credit account is Go's orders module: the Payments app and the quotation form both read it. */
export { customerAccountQuery, customerAccountsList, setCustomerAccountMutation } from './queries';
export type { CustomerAccountRow } from './schemas';
export { CREDIT_STATE_LABEL } from './credit-copy';
export { default as OrdersApp } from './components/OrdersApp.svelte';
/** The Payments app records a payment on an invoice's order with the same dialog the order detail uses. */
export { default as PaymentDialog } from './components/PaymentDialog.svelte';
