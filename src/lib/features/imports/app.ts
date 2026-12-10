/**
 * The import wizard, fetched when a kind's import page opens (the route passes the loader to the page, which mounts it
 * with `LazyComponent`): its own chunks are the `imports` area of `scripts/size/areas.mjs`, never the barrel the apps read.
 */
export { default as ImportWizard } from './components/ImportWizard.svelte';
