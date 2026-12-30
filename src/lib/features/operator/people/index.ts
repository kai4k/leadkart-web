/**
 * Barrel - public surface of this feature module. Its components are `operator-people-screens.ts`, for the People app's pages only.
 */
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
