/**
 * Stock feature barrel: the medicine catalogue, its batches (FEFO) and the stock ledger, on Go's `/inventory`
 * routes. The pages import the app component; the quotation form reads the catalogue through `listProducts`;
 * everything else is reached through the gateway files.
 */
export { listBatches } from './api';
export { createProductPicker } from './product-picker.svelte.ts';
export { default as StockApp } from './components/StockApp.svelte';
