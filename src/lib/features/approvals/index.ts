/**
 * Orders' discount and write-off approval requests: the Discounts and Write-offs sections of the Approvals app (whose
 * Permissions section is the permission-requests feature).
 */
export * from './schemas';
export { approvalsList } from './queries';
export { approvalRow, approvalState, approvalAmount } from './view-models';
export { default as ApprovalDetail } from './components/ApprovalDetail.svelte';
