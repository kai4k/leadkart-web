/** Leaver handover (ADR 0076): a leaver's leads wait until the team lead reassigns them. */
export { default as HandoverLeadsPanel } from './components/HandoverLeadsPanel.svelte';
export { default as HandoverDialog } from './components/HandoverDialog.svelte';
export { bulkAssignSummary, handoverCounts, leadIdChunks } from './view-models.ts';
export type { BulkAssignRequest, BulkAssignResult, HandoverLead } from './schemas.ts';
