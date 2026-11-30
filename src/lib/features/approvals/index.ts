/**
 * The Approvals app and Orders' discount and write-off approval requests (its Discounts and Write-offs sections; its
 * Permissions section is the permission-requests feature's pieces).
 */
export * from './schemas';
/** The Approvals app (`/approvals/{box}/{kind}/{id?}`): permission requests, discounts and write-offs. */
export { default as ApprovalsApp } from './components/ApprovalsApp.svelte';
