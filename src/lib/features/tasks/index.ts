/** Tasks feature: a leaver's open tasks are handed over like their leads (ADR 0076 G4e). */
export { default as TasksHandoverPanel } from './components/TasksHandoverPanel.svelte';
export { tasksSummaryQuery } from './queries.ts';
export { openTaskCounts, taskReassignSummary, taskStateLabel } from './view-models.ts';
export type { WorkItem, BulkReassignResult } from './schemas.ts';
