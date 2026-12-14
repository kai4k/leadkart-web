/**
 * The impersonation session's scoped token (ADR 0045, AWS STS AssumeRole): the BFF holds it so an operator who
 * impersonates a company acts AS that company (leadkart-go `docs/BFF_API_CHANGES.md` section 3, rows 35, 58, 66).
 *
 *   - Held: `POST /v1/platform/impersonation/sessions` answered through the proxy writes the answer's
 *     `access_token` into the httpOnly `lk_imp` cookie (`__Host-lk_imp` in production), for the session's lifetime.
 *     Go mints no refresh token for a session and the contract says never to refresh it: the token lives exactly as
 *     long as its session (`access_token_expires_at_utc` equals `expires_at_utc`).
 *   - Used: while it is held, the proxy and `goFetch` send it as the Bearer of every route `bearerFor` answers
 *     `impersonation` for, and the operator's own token for the rest. The browser never chooses: nothing it sends is
 *     read here, and the token never reaches it (the create answer is scrubbed).
 *   - Exclusive with the operator scope: holding a session clears `lk_op_tenant`, entering a scope clears this, and
 *     no call ever carries `X-Tenant-Id` with the scoped token.
 *   - Ended: a successful DELETE of the held session, any Go 401 with the Bearer challenge answered to the scoped
 *     token (`stale_token` once the session ended or expired), the operator's sign-out or any end of the operator's
 *     own session (`clearAuthCookies`).
 *   - Bound to the operator: the token's `act.sub` must be the person of the access cookie, so a token left behind by
 *     one person is never sent for the next one who signs in in the browser.
 *
 * The context fingerprint covers the held session (`scope.ts` `scopeFingerprint`): a page loaded before a session
 * started, or after it ended, is refused (409 `scope_changed`) before Go is called, so no write meant for one actor
 * ever goes out as the other.
 */
import type { Cookies } from '@sveltejs/kit';
import { z } from 'zod';
import { decodeJwtActor, decodeJwtPrincipal } from '../api/jwt.ts';
import { isProd } from './config.ts';
import { ACCESS_COOKIE, IMPERSONATION_COOKIE } from './cookies.ts';

/** Go caps a session at 240 minutes (`CreateImpersonationSessionRequest.duration_minutes`). */
const MAX_SESSION_SECONDS = 240 * 60;
/** A cookie value the browsers keep (4096 bytes for name, value and attributes together). */
const MAX_TOKEN_LENGTH = 3800;

/** A held session: its id (`act.session_id`, the id Go's create answer names) and its scoped token. */
export interface HeldImpersonation {
	sessionId: string;
	token: string;
}

/** Which token a call carries while a session is held. */
export type Bearer = 'impersonation' | 'own';

/**
 * The tenant plane under `/platform`: the caller's own company's marketplace and lead credits (Go debits and fills
 * the CALLER's company). Every method goes out as the company: Go keeps the two reads open to a session and refuses
 * the purchase (BFF_API_CHANGES row 66), where the operator's token would buy a lead read on the company's page into
 * the operator's home company. The top-up credits a named company: platform-only, the operator's.
 */
const TENANT_PLANE_UNDER_PLATFORM = /^v1\/platform\/(?:marketplace\/|lead-credits\/balance$)/;

/**
 * The operator's own account, which Go refuses a session (change password, the sessions list and sign-out of
 * devices, own activity): tenant-independent and about the person, so they go out as the operator.
 */
const OWN_ACCOUNT = /^v1\/auth\/(?:change-password|me\/activity|sessions(?:\/[^/]+)?)$/;

/**
 * THE route decision while a session is held, the same for every method: the scoped token for the tenant plane
 * (`TENANT_PLANE_UNDER_PLATFORM` included), the operator's own for every other `/v1/platform/*` route (listing, opening and ending sessions included)
 * and for the operator's own account. Everything else is the tenant plane: the routes Go refuses a session there
 * (permission and email-change decisions, search, tenant registration and lifecycle, preferences) go out as the
 * company and Go answers 403 `impersonation_not_allowed`, because the operator's token would act in the operator's
 * home company on ids read from the impersonated company's pages. `path` is `v1/...` (the proxy) or `/v1/...` with a
 * query (`goFetch`).
 */
export function bearerFor(path: string): Bearer {
	const [route = ''] = path.replace(/^\//, '').split('?');
	if (route === 'v1/platform' || route.startsWith('v1/platform/')) {
		return TENANT_PLANE_UNDER_PLATFORM.test(route) ? 'impersonation' : 'own';
	}
	return OWN_ACCOUNT.test(route) ? 'own' : 'impersonation';
}

const SESSIONS = 'v1/platform/impersonation/sessions';
const SESSION_ROUTES = /^v1\/platform\/impersonation\/sessions(?:\/[^/]+)?$/;

/**
 * Whether a call with the operator's token carries the operator scope (X-Tenant-Id and the reason): every route but
 * the impersonation sessions. Those are the operator's own, platform-wide, and Go refuses an identity write under a
 * foreign company's scope (BFF_API_CHANGES row 53): a session opens, lists and ends the same from inside a scope.
 */
export function sendsOperatorScope(path: string): boolean {
	const [route = ''] = path.replace(/^\//, '').split('?');
	return !SESSION_ROUTES.test(route);
}

/** The person of the access cookie, or null without a readable one. */
function operatorOf(cookies: Cookies): string | null {
	const access = cookies.get(ACCESS_COOKIE());
	if (!access) return null;
	try {
		return decodeJwtPrincipal(access).personId;
	} catch {
		return null;
	}
}

/** The session a token belongs to when it is an impersonation token of `operator`, else null. */
function sessionOf(token: string, operator: string): string | null {
	const actor = decodeJwtActor(token);
	return actor !== null && actor.subject === operator ? actor.sessionId : null;
}

/** The held session, or null: no cookie, no signed-in operator, or a token that is not this operator's session's. */
export function readImpersonation(cookies: Cookies): HeldImpersonation | null {
	const token = cookies.get(IMPERSONATION_COOKIE());
	if (!token) return null;
	const operator = operatorOf(cookies);
	if (operator === null) return null;
	const sessionId = sessionOf(token, operator);
	return sessionId === null ? null : { sessionId, token };
}

/** The fields of Go's create answer the BFF needs (`CreateImpersonationSessionResponse`). */
const createdSchema = z.object({
	session_id: z.string().min(1),
	expires_at_utc: z.string(),
	access_token: z.string().min(1).max(MAX_TOKEN_LENGTH),
	access_token_expires_at_utc: z.string()
});

/**
 * Hold the session Go just opened: write its scoped token into `lk_imp`, for as long as the earlier of the session
 * and the token lives (capped at Go's 240 minutes). Returns the session id, or null with nothing written when the
 * answer cannot be held: not the create answer, a token that is not this session's impersonation token for the
 * signed-in operator, an expiry that is unreadable or past, or a token too large for a cookie.
 */
export function holdImpersonation(cookies: Cookies, answer: unknown): string | null {
	const parsed = createdSchema.safeParse(answer);
	if (!parsed.success) return null;
	const created = parsed.data;
	const operator = operatorOf(cookies);
	if (operator === null || sessionOf(created.access_token, operator) !== created.session_id) {
		return null;
	}
	const ends = Math.min(
		Date.parse(created.expires_at_utc),
		Date.parse(created.access_token_expires_at_utc)
	);
	const left = Math.floor((ends - Date.now()) / 1000);
	if (!Number.isFinite(left) || left < 1) return null;
	cookies.set(IMPERSONATION_COOKIE(), created.access_token, {
		path: '/',
		httpOnly: true,
		secure: isProd(),
		sameSite: 'strict',
		maxAge: Math.min(left, MAX_SESSION_SECONDS)
	});
	return created.session_id;
}

/** The session a create answer names (to end one the BFF could not hold), or null. */
export function sessionIdOf(answer: unknown): string | null {
	const parsed = createdSchema.pick({ session_id: true }).safeParse(answer);
	return parsed.success ? parsed.data.session_id : null;
}

/** A DELETE of the HELD session (`v1/platform/impersonation/sessions/{id}`): its success ends what the BFF holds. */
export function endsHeldSession(
	method: string,
	path: string,
	held: HeldImpersonation | null
): boolean {
	return held !== null && method === 'DELETE' && path === `${SESSIONS}/${held.sessionId}`;
}
