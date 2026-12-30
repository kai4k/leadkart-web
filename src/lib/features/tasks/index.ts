/**
 * Tasks feature barrel: a leaver's open tasks are handed over like their leads (ADR 0076 G4e). The handover panel is
 * `task-handover-exports.ts` (the Team pages); other features read the view models and types here.
 */
export { openTaskCounts, taskReassignSummary, taskStateLabel } from './view-models.ts';
export type { WorkItem, BulkReassignResult } from './schemas.ts';
