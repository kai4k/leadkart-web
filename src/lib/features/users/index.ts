/**
 * Users feature barrel — tenant user management surface.
 */
export * from './api';
export * from './schemas';
export * from './types';
export * from './view-models';
export * from './view-models-lifecycle';
export * from './view-models-team';
export { holdingsLines } from './view-models-handover';
export * from './queries';
export { createMemberPermissions } from './member-permissions.svelte.ts';
export { createMemberPicker, type MemberPicker } from './member-picker.svelte.ts';
export { createDirectoryPicker, type DirectoryPicker } from './directory-picker.svelte.ts';
export { default as TeamApp } from './components/TeamApp.svelte';
export { default as HandoverTray } from './components/HandoverTray.svelte';
export { default as HierarchyApp } from './components/HierarchyApp.svelte';
export { default as DeactivateUserDialog } from './components/DeactivateUserDialog.svelte';
export { default as TransferReportsDialog } from './components/TransferReportsDialog.svelte';
export { default as RoleAssignmentDrawer } from './components/RoleAssignmentDrawer.svelte';
export { default as ManagerSelectorDrawer } from './components/ManagerSelectorDrawer.svelte';
export { default as PermissionOverridesPanel } from './components/PermissionOverridesPanel.svelte';
