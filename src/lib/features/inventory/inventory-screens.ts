/**
 * The Stock app, for its own pages only. It is not in the barrel: Orders, Purchase and Targets read the barrel for the
 * product picker, and a Svelte component module is never tree-shaken, so a barrel that carried the app would load it
 * there too.
 */
export { default as BatchRegister } from './components/BatchRegister.svelte';
export { default as MovementRegister } from './components/MovementRegister.svelte';
export { default as StockApp } from './components/StockApp.svelte';
