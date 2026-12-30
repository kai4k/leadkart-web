/**
 * Barrel - public surface of this feature module: schemas, view-models, the company picker and types. The Companies
 * app's components are reached by its own pages through `operator-tenants-screens.ts`: other operator pieces read this barrel for the
 * picker, and a Svelte component module is never tree-shaken, so a component here would load wherever it is read.
 */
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
