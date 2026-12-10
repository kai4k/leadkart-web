/**
 * Search feature barrel — global command-palette search across leads,
 * orders, products, members, tenants.
 */
export * from './api';
export * from './schemas';
/** The top bar's palette, fetched on idle or its first open (`LazyComponent`), never with the page. */
export const loadCommandPalette = () => import('./components/CommandPalette.svelte');
