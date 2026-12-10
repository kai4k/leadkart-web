/**
 * Search feature barrel — global command-palette search across leads,
 * orders, products, members, tenants.
 */
export * from './api';
export * from './schemas';
// the top bar's palette, loaded on its first open (the palette itself is `components/CommandPalette.svelte`)
export { default as CommandPalette } from './components/CommandPaletteLoader.svelte';
