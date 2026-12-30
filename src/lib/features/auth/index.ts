/**
 * Auth feature barrel.
 *
 * Public surface for the sign-in and account screens plus the session store (the de-facto auth
 * service today).
 *
 * Selectively re-exported (no `export *`) — schemas.ts and types.ts both
 * declare overlapping names like LoginRequest; the explicit list below
 * resolves the ambiguity in favour of the curated types module.
 */
export { logout, getMyProfile, listSessions, revokeSession, revokeOtherSessions } from './api';
export type { Capabilities } from './api';

export {
	myProfileQuery,
	mySessionsQuery,
	revokeSessionMutation,
	revokeOtherSessionsMutation
} from './queries';

export { displayName, initials, userStatus, USER_STATUS_OPTIONS } from './view-models';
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

// "Confirm it's you": the operator's company entry, impersonation and the context banner share it.
export { createStepUp, type StepUp } from './step-up.svelte';
// The sign-in pages' forms (`auth-screens.ts`) and the account sections (`account-settings-screens.ts`) are not here: the shell reads this barrel, so a section
// here loaded its form fields and TanStack Table on every page's first load (2026-12-10, the first-load task).
