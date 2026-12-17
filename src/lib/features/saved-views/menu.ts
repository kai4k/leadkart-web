/**
 * The saved views menu a list renders into `ListToolbar`'s `views` slot. Its own entry, not the barrel: a Svelte
 * component in the barrel would load in every app that reads the barrel (`feature-barrels-no-app.test.ts`).
 */
export { default as SavedViewsMenu } from './components/SavedViewsMenu.svelte';
