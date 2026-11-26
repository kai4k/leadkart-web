/**
 * Permission requests feature barrel — workflow for members to ask for a time-bound permission and for the people
 * above them (or an operator) to decide. The route imports the app component.
 */
export * from './api';
export * from './schemas';
export * from './view-models';
export { default as PermissionRequestsApp } from './components/PermissionRequestsApp.svelte';
