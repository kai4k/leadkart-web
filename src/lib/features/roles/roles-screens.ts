/**
 * The Roles app, for its own pages only. It is not in the barrel: Team, Approvals and permission requests read the
 * barrel for role reads and the permission picker, and a Svelte component module is never tree-shaken, so a barrel
 * that carried the app would load it in all of them.
 */
export { default as RolesApp } from './components/RolesApp.svelte';
