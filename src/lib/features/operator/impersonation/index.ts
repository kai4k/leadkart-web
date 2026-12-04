/**
 * Barrel - public surface of this feature module. The shell reads it for the banner, so the Companies app's
 * dialog (ImpersonateModal) is reached through `app.ts` instead.
 */
export { default as ImpersonationBanner } from './components/ImpersonationBanner.svelte';
export { impersonation } from './stores/impersonation.svelte';
export {
	createImpersonationSessionRequestSchema,
	createImpersonationSessionResponseSchema,
	impersonationSessionDtoSchema,
	listImpersonationSessionsResponseSchema
} from './schemas.ts';
