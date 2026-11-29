/**
 * Orders feature barrel: the Orders app (orders and quotations, list + record). Everything else is imported by its
 * path.
 */
export { orderStateLabel } from './view-models';
// the catalogue typeahead other features pick a product with (the Targets report's product lines)
export { createProductPicker } from './product-picker.svelte';
export { default as OrdersApp } from './components/OrdersApp.svelte';
