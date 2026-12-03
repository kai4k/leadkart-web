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
// The sign-in pages' forms are `app.ts`, not here (the shell reads this barrel). The account sections stay: SessionsList
// renders a DataTable, and out of the shell's chunk TanStack Table splits into chunks of its own that cost the shared
// total more than the sections save (measured 2026-12-04: shared +1.7 kB, Settings +3.0 kB).
export { default as ProfileForm } from './components/ProfileForm.svelte';
export { default as ChangePasswordForm } from './components/ChangePasswordForm.svelte';
export { default as ChangeEmailForm } from './components/ChangeEmailForm.svelte';
export { default as SessionsList } from './components/SessionsList.svelte';
