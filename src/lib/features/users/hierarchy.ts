/**
 * The org chart (the Team app's hierarchy page), for that page only. It is not in `app.ts`: the Companies app reads
 * `app.ts` for a company's members list, and a Svelte component module is never tree-shaken, so an `app.ts` that
 * carried the chart would load it there too.
 */
export { default as HierarchyApp } from './components/HierarchyApp.svelte';
