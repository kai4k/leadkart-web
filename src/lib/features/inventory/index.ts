/**
 * Stock feature barrel: what other features use from Stock (the medicine catalogue, its batches (FEFO) and the stock
 * ledger, on Go's `/inventory` routes): the one product picker (a quotation's lines, a target's product lines, a
 * purchase order's lines) and a product's batches. The app itself is `inventory-screens.ts` (its own pages); everything else is
 * reached through the gateway files.
 */
export { listAllBatches, listBatchRegister } from './api';
export { batchName, movementLabel } from './view-models';
export { reverseMovementMutation } from './queries';
export { createProductPicker } from './product-picker.svelte.ts';
