/**
 * Stock feature barrel: the medicine catalogue, its batches (FEFO) and the stock ledger, on Go's `/inventory`
 * routes. The pages import the app component; everything else is reached through the gateway files.
 */
export { STOCK_VIEWS, type StockView } from './view-models';
export { default as StockApp } from './components/StockApp.svelte';
