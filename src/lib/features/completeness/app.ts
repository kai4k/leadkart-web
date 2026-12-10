/**
 * The "Complete your data" page, for its route only: not in the barrel, which the Home and every detail pane read (a
 * Svelte component module is never tree-shaken, so a barrel that carried the page would load it there too).
 */
export { default as CompletenessPage } from './components/CompletenessPage.svelte';
