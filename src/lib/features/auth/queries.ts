/**
 * Auth feature query hooks.
 *
 * myProfileQuery      — caller's own membership profile (GET /v1/users/:id).
 * mySessionsQuery     — caller's active session families.
 * revokeSessionMutation, revokeOtherSessionsMutation.
 *
 * API note: @tanstack/svelte-query v6 uses Accessor<Options> — options
 * must be wrapped in a function `() => ({ ... })`. Results are Svelte 5
 * reactive state accessed directly (no `$` prefix needed).
 */
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { useOptimisticMutation } from '#lib/hooks/index.ts';
import * as api from './api';
import type { SessionDto } from './types';

const profileKey = (membershipId: string) => ['me', 'profile', membershipId] as const;
const sessionsKey = queryRoots.mySessions;
const mfaKey = ['me', 'mfa'] as const;

// ── Profile ────────────────────────────────────────────────────────

/**
 * Caller's own membership profile. membershipId comes from the session
 * principal (injected by the layout or caller).
 */
export function myProfileQuery(getMembershipId: () => string) {
	return createQuery(() => {
		const membershipId = getMembershipId();
		return {
			queryKey: profileKey(membershipId),
			queryFn: ({ signal }) => api.getMyProfile(membershipId, signal),
			enabled: Boolean(membershipId),
			staleTime: 2 * 60_000
		};
	});
}

// ── Second factor ──────────────────────────────────────────────────

export function mfaStatusQuery() {
	return createQuery(() => ({
		queryKey: mfaKey,
		queryFn: ({ signal }) => api.mfaStatus(signal)
	}));
}

// Keys and codes are one-time secrets: `gcTime: 0` keeps none in the mutation cache.

export function regenerateRecoveryCodesMutation() {
	return createResourceMutation({
		fn: () => api.regenerateRecoveryCodes(),
		invalidate: () => [mfaKey],
		inlineErrors: true,
		gcTime: 0
	});
}

export function startAuthenticatorMutation() {
	return createResourceMutation({
		fn: () => api.startAuthenticator(),
		invalidate: () => [],
		inlineErrors: true,
		gcTime: 0
	});
}

export function confirmAuthenticatorMutation() {
	return createResourceMutation({
		fn: (code: string) => api.confirmAuthenticator(code),
		invalidate: () => [mfaKey],
		inlineErrors: true,
		gcTime: 0
	});
}

// ── Sessions ───────────────────────────────────────────────────────

/** The caller's active session families: the key and the read (the list, and the first screen a load reads). */
export const mySessionsRead = (via?: LoadTransport) => ({
	queryKey: sessionsKey,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.listSessions(signal, via)
});

/** Caller's active session families. */
export function mySessionsQuery() {
	return createQuery(() => ({ ...mySessionsRead(), staleTime: 60_000 }));
}

/** Revoke a single session family. Optimistic: removes it from the list immediately. */
export function revokeSessionMutation() {
	const qc = useQueryClient();
	return useOptimisticMutation<string, void, { previous?: SessionDto[] }>({
		fn: (familyId) => api.revokeSession(familyId),
		cancelKeys: () => [sessionsKey],
		onMutate: () => ({ previous: qc.getQueryData<SessionDto[]>(sessionsKey) }),
		applyOptimistic: (familyId, { previous }) => {
			if (previous) {
				qc.setQueryData<SessionDto[]>(
					sessionsKey,
					previous.filter((s) => s.family_id !== familyId)
				);
			}
		},
		rollback: (_familyId, { previous }) => {
			if (previous) qc.setQueryData<SessionDto[]>(sessionsKey, previous);
		},
		invalidate: () => [sessionsKey],
		successToast: 'Session revoked'
	});
}

/**
 * Revoke every other session (Go keeps this device's: `except_current`).
 * The id travels in the variables: `mutate({ keepFamilyId })`.
 */
export function revokeOtherSessionsMutation() {
	const qc = useQueryClient();
	return useOptimisticMutation<
		{ keepFamilyId: string | null },
		{ revoked_count: number },
		{ previous?: SessionDto[] }
	>({
		fn: () => api.revokeOtherSessions('user_revoked_others'),
		cancelKeys: () => [sessionsKey],
		onMutate: () => ({ previous: qc.getQueryData<SessionDto[]>(sessionsKey) }),
		applyOptimistic: ({ keepFamilyId }, { previous }) => {
			if (previous && keepFamilyId) {
				qc.setQueryData<SessionDto[]>(
					sessionsKey,
					previous.filter((s) => s.family_id === keepFamilyId)
				);
			}
		},
		rollback: (_vars, { previous }) => {
			if (previous) qc.setQueryData<SessionDto[]>(sessionsKey, previous);
		},
		invalidate: () => [sessionsKey],
		successToast: (_vars, { revoked_count }) =>
			revoked_count > 0
				? // Go counts only the sessions it ended: this device's is kept (`except_current`)
					`Signed out of ${revoked_count} other device${revoked_count === 1 ? '' : 's'}`
				: 'No other devices are signed in'
	});
}
