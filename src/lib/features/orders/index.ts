/**
 * Orders feature barrel: the Orders app (orders and quotations, list + record). Everything else is imported by its
 * path.
 */
export { orderStateLabel } from './view-models';
export { default as OrdersApp } from './components/OrdersApp.svelte';
/** The Payments app records a payment on an invoice's order with the same dialog the order detail uses. */
export { default as PaymentDialog } from './components/PaymentDialog.svelte';
