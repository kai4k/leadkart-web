/**
 * The Orders app, for its own pages only. It is not in the barrel: Payments reads the barrel for the credit account
 * and the payment dialog, and a Svelte component module is never tree-shaken, so a barrel that carried the app would
 * load it there too.
 */
export { default as OrdersApp } from './components/OrdersApp.svelte';
