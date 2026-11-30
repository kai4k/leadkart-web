/**
 * Stock feature barrel: the medicine catalogue, its batches (FEFO) and the stock ledger, on Go's `/inventory`
 * routes. The pages import the app component; the one product picker (a quotation's lines, a target's product lines,
 * a purchase order's lines) and a product's batches are read through here; everything else is reached through the
 * gateway files.
 */
export { listBatches } from './api';
export { createProductPicker } from './product-picker.svelte.ts';
export { default as StockApp } from './components/StockApp.svelte';
