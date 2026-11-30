/**
 * Purchase feature barrel: the supplier side of the company (suppliers, purchase orders, goods in, bills, payments,
 * returns, packing material and job work), one app. The routes import the app; Home reads the summary for its
 * Purchase card; everything else is reached through the gateway files.
 */
export { default as PurchaseApp } from './components/PurchaseApp.svelte';
export { purchaseSummaryQuery } from './queries.ts';
export type { PurchaseSummaryDto } from './schemas.ts';
