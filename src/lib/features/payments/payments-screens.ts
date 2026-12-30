/**
 * The Payments app, for its own pages only. It is not in the barrel: the Leads page reads the barrel for the credit
 * tray, and a Svelte component module is never tree-shaken, so a barrel that carried the app would load it there too.
 */
export { default as PaymentsApp } from './components/PaymentsApp.svelte';
