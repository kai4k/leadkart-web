/**
 * Payments feature barrel: what another app's page uses from Payments. The app itself is `app.ts` (its own pages);
 * everything else is imported by its path.
 */
/** A customer's credit account as a tray: the Payments app shows it on an invoice, the Leads page on the lead. */
export { default as CustomerAccountTray } from './components/CustomerAccountTray.svelte';
