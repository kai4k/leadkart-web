/**
 * Barrel - public surface of this feature module.
 */
export { default as PeopleApp } from './components/PeopleApp.svelte';
export { default as StaffEmailChanges } from './components/StaffEmailChanges.svelte';
export {
	personDtoSchema,
	listPersonMembershipsResponseSchema,
	globalSuspendRequestSchema
} from './schemas.ts';
export {
	personDisplayName,
	personLifecycleKey,
	personLifecycle,
	canGloballySuspend,
	canLiftSuspension
} from './view-models.ts';
export type { PersonDto } from './types.ts';
