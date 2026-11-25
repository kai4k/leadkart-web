/**
 * Orders feature barrel — 11-state order lifecycle (quotation_draft →
 * complete | cancelled), quotation revisions, payments, invoices, credit
 * notes. State-based per ADR 0035 (no event sourcing at v0.1).
 */
export * from './api';
export * from './schemas';
export * from './view-models';
// The quotations list has no page yet (it is a page-rebuild item); its query is the feature's surface until then.
export { quotationsInfiniteQuery } from './queries';
export { default as OrdersList } from './components/OrdersList.svelte';
export { default as OrderDetail } from './components/OrderDetail.svelte';
