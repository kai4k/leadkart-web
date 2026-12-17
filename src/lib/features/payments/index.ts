/**
 * Payments feature barrel: what another app's page uses from Payments. The app itself is `app.ts` (its own pages);
 * everything else is imported by its path.
 */
/**
 * A customer's credit account as a tray: the Payments app shows it on an invoice, the Leads page on the lead. The
 * Leads page fetches it with the open lead (`LazyPage`): a list with no lead open carries none of it.
 */
export const loadCustomerAccountTray = () => import('./components/CustomerAccountTray.svelte');
