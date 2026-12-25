/**
 * The tasks app (its own entry, not the barrel: a Svelte component in the barrel would load in every app that reads it
 * for view models, `feature-barrels-no-app.test.ts`).
 */
export { default as TasksApp } from './components/TasksApp.svelte';
export { default as TaskSeriesApp } from './components/SeriesApp.svelte';
