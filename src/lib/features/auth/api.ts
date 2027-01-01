/**
 * Typed wrappers around the leadkart-go Identity auth endpoints.
 * Per `architecture.md` "Cross-cutting query contracts": typed feature
 * API calls, NOT raw fetch in components.
 *
 * Each response is parsed through its Zod schema before being handed
 * to callers — boundary validation per industry canon (Stripe SDK,
 * tRPC, TanStack Query). Schema mismatch surfaces here, not deep in
 * the call stack.
 *
 * BFF auth model: sign-in and the forced change are
 * form actions (src/routes/(auth)/*, (app)/must-change-password); logout POSTs
 * to /auth/logout, which handles cookie management. All other API calls
 * go through /api/[...path] proxy which injects Bearer from cookie.
 * The browser never sees access_token or refresh_token.
 *
 * Surface covers authenticated-user flows: logout, profile read and session list/revoke.
 * Password change and profile update are form actions (src/routes/(app)/settings/account/*).
 */
import { CaptchaChallenge } from '#lib/api/generated/contract/auth.ts';
import { seg } from '#lib/utils/path-segment.ts';
import { ApiError } from '#lib/api/api-errors.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { getCsrfToken } from '#lib/api/csrf.ts';
import {
	userDtoSchema,
	listSessionsResponseSchema,
	revokeOtherSessionsResponseSchema,
	mfaStatusSchema,
	mfaSecretSchema,
	recoveryCodesSchema,
	type capabilitiesSchema
} from './schemas';
import type { CaptchaChallengeDto, UserDto, SessionDto } from './types';
import { z } from 'zod';

export type Capabilities = z.output<typeof capabilitiesSchema>;

/**
 * The sign-in captcha's challenge (ADR 0093), read before anyone is signed in. The schema passes unknown fields
 * through: the solution posts the challenge back and Go checks its signature over all of it.
 */
export function fetchLoginChallenge(): Promise<CaptchaChallengeDto> {
	return api.get('/auth/login-challenge', CaptchaChallenge, { anonymous: true, timeoutMs: 5000 });
}

// Login was migrated to a SvelteKit form action at
// src/routes/(auth)/signin/+page.server.ts — per the "per-route shape"
// principle (forms → form actions, lists → TanStack). The action runs
// server-side, calls Go directly, sets cookies, and redirects in one
// handler. No browser-facing login() function is needed.

/**
 * BFF logout — POSTs to /auth/logout (BFF) which revokes server-side
 * and clears all three cookies. After this returns, the browser has
 * no auth state. Rejects when the BFF refused: the cookies are then still set.
 */
export async function logout(): Promise<void> {
	const csrf = getCsrfToken();
	const response = await fetch('/auth/logout', {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			...(csrf ? { 'x-csrf-token': csrf } : {})
		},
		credentials: 'same-origin'
	});
	if (!response.ok) throw ApiError.fromResponse(response, null);
}

/** Confirm the second factor of this session (POST /api/auth/step-up, which keeps the new token in the cookie). */
export async function stepUp(code: string): Promise<void> {
	await api.postResource('/auth/step-up', { code }, z.null());
}

/** The caller's own second factor. */
export function mfaStatus(signal?: AbortSignal) {
	return api.get('/v1/auth/me/mfa', mfaStatusSchema, { signal });
}

/** Ten new recovery codes; the old ones stop working. Needs a confirmed second factor within 5 minutes. */
export function regenerateRecoveryCodes() {
	return api.postJson('/v1/auth/me/mfa/recovery-codes', undefined, recoveryCodesSchema);
}

/** A new authenticator key; the old one works until a code from this one is proved. Needs a step-up. */
export function startAuthenticator() {
	return api.postJson('/v1/auth/me/mfa/enrolment', undefined, mfaSecretSchema);
}

/** Prove the new key: it replaces the old one and answers ten recovery codes. */
export function confirmAuthenticator(code: string) {
	return api.postJson('/v1/auth/me/mfa/enrolment/confirmation', { code }, recoveryCodesSchema);
}

/**
 * Authenticated. Server scopes to the caller's own membership when
 * `membershipId` matches the JWT's `membership_id` claim.
 */
export function getMyProfile(membershipId: string, signal?: AbortSignal): Promise<UserDto> {
	return api.get(`/v1/users/${seg(membershipId)}`, userDtoSchema, { signal });
}

/**
 * List active session families for the caller.
 */
export async function listSessions(
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<SessionDto[]> {
	return (await api.get('/v1/auth/sessions', listSessionsResponseSchema, { signal, via })).sessions;
}

/**
 * Revoke a single session family by ID. 204 on success.
 */
export async function revokeSession(familyId: string): Promise<void> {
	await api.delete(`/v1/auth/sessions/${seg(familyId)}`);
}

/**
 * Revokes every session except the one this access token belongs to (`except_current`, which Go honours:
 * 409 `current_session_unknown` when the token names no session, nothing revoked). `revoked_count` counts
 * the sessions it ended, never the kept one.
 */
export async function revokeOtherSessions(reason?: string): Promise<{ revoked_count: number }> {
	const body: { except_current: true; reason?: string } = { except_current: true };
	if (reason) body.reason = reason;
	return api.deleteJson('/v1/auth/sessions', body, revokeOtherSessionsResponseSchema);
}
