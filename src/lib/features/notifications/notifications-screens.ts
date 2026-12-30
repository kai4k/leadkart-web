/**
 * The inbox's presentational body and its day grouping, for the catalogue only. They are not in the barrel: the shell
 * reads the barrel on every page, and a Svelte component module is never tree-shaken (nor is a module the grouping
 * reaches: the categories read the users barrel), so a barrel that carried them would load them there.
 */
export { default as InboxPanel } from './components/InboxPanel.svelte';
export { groupByDay } from './view-models.ts';
