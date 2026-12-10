/**
 * The Companies app's components, for its own pages only (the directory and the scope's settings section). They are
 * not in the barrel: other operator pieces read it for the company picker, and a Svelte component module is never
 * tree-shaken, so a barrel that carried them would load them wherever it is read.
 */
export { default as CompaniesApp } from './components/CompaniesApp.svelte';
export { default as SuspendDialog } from './components/SuspendDialog.svelte';
export { default as TenantActionPanel } from './components/TenantActionPanel.svelte';
/** The Companies app's first-screen reads, for its route's load. */
export { companiesFirstScreen } from './first-screen';
