/**
 * Barrel - public surface of this feature module. Only the Companies app reads it, so it also carries the "act as a
 * member" dialog (impersonation): the impersonation barrel is read by the shell for its banner on every page, and a
 * Svelte component module is never tree-shaken, so the dialog there would load in every app.
 */
export { default as TenantActionPanel } from './components/TenantActionPanel.svelte';
export { default as SuspendDialog } from './components/SuspendDialog.svelte';
export { default as CompaniesApp } from './components/CompaniesApp.svelte';
export { default as ImpersonateModal } from '../impersonation/components/ImpersonateModal.svelte';
export {
	registerTenantRequestSchema,
	registerTenantResponseSchema,
	suspendTenantRequestSchema,
	tenantDtoSchema,
	listAllTenantsResponseSchema
} from './schemas.ts';
export { canSuspend, canActivate } from './view-models.ts';
export { createCompanyPicker } from './company-picker.svelte.ts';
export type { TenantDto } from './types.ts';
