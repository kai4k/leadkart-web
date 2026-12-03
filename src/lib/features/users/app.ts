/**
 * The Team app's members list, for its own pages (and a company's members in the Companies app), and the handover
 * tray the catalogue shows. They are not in the barrel: most apps read the barrel for names and pickers, and a Svelte
 * component module is never tree-shaken, so a barrel that carried them would load them in every one of those apps. The
 * org chart is `hierarchy.ts` (the Team app only).
 */
export { default as TeamApp } from './components/TeamApp.svelte';
export { default as HandoverTray } from './components/HandoverTray.svelte';
