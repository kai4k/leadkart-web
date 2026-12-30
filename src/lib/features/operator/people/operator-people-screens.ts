/**
 * The People app's components, for its own pages only (the persons directory and the staff email-change queue). They
 * are not in the barrel: a Svelte component module is never tree-shaken, so a barrel that carried them would load them
 * wherever it is read.
 */
export { default as PeopleApp } from './components/PeopleApp.svelte';
export { default as StaffEmailChanges } from './components/StaffEmailChanges.svelte';
/** The staff email-change queue's first-screen reads, for its route's load. */
export { staffEmailChangesFirstScreen } from './first-screen';
