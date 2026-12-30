/**
 * The Team app (the members list and the hierarchy), for its own pages only, and the handover tray the catalogue
 * shows. They are not in the barrel: most apps read the barrel for names and pickers, and a Svelte component module
 * is never tree-shaken, so a barrel that carried them would load them in every one of those apps.
 */
export { default as TeamApp } from './components/TeamApp.svelte';
export { default as HierarchyApp } from './components/HierarchyApp.svelte';
export { default as HandoverTray } from './components/HandoverTray.svelte';
