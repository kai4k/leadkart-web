/** Dispatch feature barrel: consignment notes, from a packed order to delivery (or failure). The route imports the app. */
export * from './schemas';
export type { DispatchView } from './view-models';
export { default as DispatchApp } from './components/DispatchApp.svelte';
