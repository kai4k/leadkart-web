/**
 * Stock feature barrel: what other features use from Stock (the medicine catalogue, its batches (FEFO) and the stock
 * ledger, on Go's `/inventory` routes): the one product picker (a quotation's lines, a target's product lines, a
 * purchase order's lines), a product's batches, and the company's active GST rates (an import's Review warns on a rate
 * the company has not). The app itself is `app.ts` (its own pages); everything else is
 * reached through the gateway files.
 */
export { listBatches } from './api';
export { createProductPicker } from './product-picker.svelte.ts';
export { gstRatesQuery } from './queries';
