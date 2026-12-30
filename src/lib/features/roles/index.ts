/**
 * Roles feature barrel — RBAC role + capability assignment surface: what other features and pages use. The app itself
 * is `roles-screens.ts` (its own pages).
 */
export * from './api';
export * from './schemas';
export * from './types';
export * from './view-models';
export * from './queries';
export * from './permissions-catalogue';
export { createRolePermissions } from './role-permissions.svelte.ts';
/** A permission request picks its permission with the same tree the role detail uses. */
export { default as PermissionPicker } from './components/PermissionPicker.svelte';
