/**
 * The Leads app, for its own pages only. It is not in the barrel: Orders and Payments read the barrel for the lead
 * picker, and a Svelte component module is never tree-shaken, so a barrel that carried the app would load it there too.
 */
export { default as LeadsApp } from './components/LeadsApp.svelte';
