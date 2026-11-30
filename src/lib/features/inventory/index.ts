/**
 * Stock feature barrel: the medicine catalogue, its batches (FEFO) and the stock ledger, on Go's `/inventory`
 * routes. The pages import the app component; the product typeahead every feature names a catalogue product with (a
 * quote line, a target's product line) is `createProductPicker`; everything else is reached through the gateway files.
 */
export { createProductPicker, type ProductHit } from './product-picker.svelte';
export { default as StockApp } from './components/StockApp.svelte';
