/**
 * Stock change requests: a write-off or a count adjustment needs a second person. The Approvals app
 * (`features/approvals`) lists and decides them; the Move stock dialog (`features/inventory`) asks for them.
 */
export type { StockChange } from './schemas';
export { STOCK_CHANGE_BOXES, stockChangeRow } from './view-models';
export { stockChangeList } from './queries';
export { default as StockChangeDetail } from './components/StockChangeDetail.svelte';
