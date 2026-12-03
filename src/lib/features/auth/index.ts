/**
 * Auth feature barrel.
 *
 * Public surface for signin / signup / forgot-password / reset / verify
 * flows plus the session store (the de-facto auth service today).
 *
 * Selectively re-exported (no `export *`) — schemas.ts and types.ts both
 * declare overlapping names like LoginRequest; the explicit list below
 * resolves the ambiguity in favour of the curated types module.
 */
export {
	logout,
	confirmEmailChange,
	getMyProfile,
	listSessions,
	revokeSession,
	revokeOtherSessions
} from './api';
export type { Capabilities, ConfirmEmailChangeOutcome } from './api';

export {
	myProfileQuery,
	mySessionsQuery,
	revokeSessionMutation,
	revokeOtherSessionsMutation
} from './queries';

export { displayName, initials, userStatus } from './view-models';
export { can, canAny, type Tier } from './capabilities';
export { ACTION, P, isBelowAdminTier, type Permission } from './permissions';

export type {
	LoginResponse,
	SessionPrincipal,
	UserDto,
	SessionDto,
	ListSessionsResponse
} from './types';

export { session } from './stores/session.svelte';
// The forms are not here (the shell reads this barrel): the sign-in pages' are `app.ts`, the account sections'
// `account.ts`.
