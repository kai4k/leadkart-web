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
export { default as ProfileForm } from './components/ProfileForm.svelte';
export { default as ChangePasswordForm } from './components/ChangePasswordForm.svelte';
export { default as SessionsList } from './components/SessionsList.svelte';
export { default as SigninForm } from './components/SigninForm.svelte';
