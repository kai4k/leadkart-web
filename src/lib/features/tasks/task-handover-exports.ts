/**
 * A leaver's open tasks (ADR 0076 G4e), for the Team pages only: the handover panel and the count of what they hold.
 * They are not in the barrel: Leads reads the barrel for a task's state, and a Svelte component module is never
 * tree-shaken, so a barrel that carried the panel would load it there too.
 */
export { default as TasksHandoverPanel } from './components/TasksHandoverPanel.svelte';
export { tasksSummaryQuery } from './queries.ts';
