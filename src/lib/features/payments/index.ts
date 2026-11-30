/**
 * Payments feature barrel: the Payments app (what customers owe, and the cheque register). Everything else is imported
 * by its path.
 */
export { default as PaymentsApp } from './components/PaymentsApp.svelte';
/** A customer's credit account as a tray: the Payments app shows it on an invoice, the Leads page on the lead. */
export { default as CustomerAccountTray } from './components/CustomerAccountTray.svelte';
