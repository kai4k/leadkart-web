/**
 * The one implementation of token refresh for the BFF.
 *
 * Single-flight: concurrent 401s for the same refresh token share one
 * call to Go. Without this, each request rotates the same token and Go's
 * reuse detection revokes the whole session. The result is kept for a
 * short grace window so a request that was already in flight with the
 * old cookie gets the same new pair instead of a second rotation.
 *
 * An `unavailable` result is never cached: a one-second Go blip must not
 * turn into ten seconds of forced failures.
 *
 * The map is per process. With several BFF instances, Go must tolerate a
 * rotated token being presented again within a few seconds.
 */
import { createHash } from 'node:crypto';
import { error, type Cookies } from '@sveltejs/kit';
import { z } from 'zod';
import { SESSION_EXPIRED_CODE, SESSION_RENEWAL_FAILED_MESSAGE } from '../api/api-errors.ts';
import type { SigninNotice } from '../api/signin-notice.ts';
import {
	ACCESS_COOKIE,
	clearAuthCookies,
	clearCompanyChoice,
	clearImpersonation,
	clearSigninNotice,
	mustChangePassword,
	REFRESH_COOKIE,
	setAccessCookie,
	setAuthCookies,
	setMustChangePassword,
	setSigninNotice
} from './cookies.ts';
import { goAuthFetch } from './proxy.ts';
import {
	clearDeviceRef,
	deviceHeaders,
	readDeviceRef,
	setDeviceRef,
	setDeviceToken
} from './device.ts';
import { jsonError } from './json-error-response.ts';
import { clearOperatorScope } from './scope.ts';

export const tokenPairSchema = z.object({
	access_token: z.string().min(1),
	refresh_token: z.string().min(1),
	must_change_password: z.boolean().optional(),
	/** Go's known-browser token of a full sign-in (5ap): absent on a refresh. Never reaches the browser. */
	device_token: z.string().min(1).optional()
});
export type TokenPair = z.infer<typeof tokenPairSchema>;

/**
 * The four ends of a session Go names on a rejected refresh (`reason` of 401 `refresh_rejected`:
 * leadkart-go internal/identity/ports/errcodes.go RefreshReason*, http.go handleRefresh).
 * `session_replaced` is one device at a time (ADR 0068 D15): the person signed in on another device.
 * An access token of that session is answered 401 `session_replaced` with the Bearer challenge, so
 * the one refresh path (the hook, `goFetch`, the proxy) asks Go, which refuses with this reason, and
 * the session ends with its notice. Every other refusal (unknown, revoked, reused token, deleted
 * company) carries none and must stay indistinguishable, so anything that is not exactly one of
 * these reads as `session_expired`.
 */
const REFRESH_REJECTIONS = [
	'session_expired',
	'session_replaced',
	'tenant_suspended',
	'tenant_not_active',
	// ADR 0078: a must-change session never outlives its temporary password (24 h); the sign-in page says so
	'temporary_password_expired'
] as const;
type RefreshRejection = (typeof REFRESH_REJECTIONS)[number];

export type RefreshResult =
	| { ok: true; tokens: TokenPair }
	| { ok: false; reason: 'rejected'; why: RefreshRejection }
	| { ok: false; reason: 'unavailable' };

const GRACE_MS = 10_000;
const inflight = new Map<string, Promise<RefreshResult>>();

/** What the refresh bookkeeping is keyed by: the hash of a refresh token, never the token. */
const hashOf = (token: string): string => createHash('sha256').update(token).digest('hex');

/** Which of the listed names the rejection carries. Only a name from the list leaves here, never Go's text. */
async function rejectionOf(resp: Response): Promise<RefreshRejection> {
	const body: unknown = await resp.json().catch(() => null);
	const reason =
		typeof body === 'object' && body !== null ? (body as { reason?: unknown }).reason : undefined;
	return REFRESH_REJECTIONS.find((name) => name === reason) ?? 'session_expired';
}

async function callRefresh(refresh: string, fetchFn: typeof fetch): Promise<RefreshResult> {
	let resp: Response;
	try {
		resp = await goAuthFetch('/v1/auth/refresh', { body: { refresh_token: refresh } }, fetchFn);
	} catch {
		return { ok: false, reason: 'unavailable' };
	}
	if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
		return { ok: false, reason: 'rejected', why: await rejectionOf(resp) };
	}
	if (!resp.ok) return { ok: false, reason: 'unavailable' };

	const parsed = tokenPairSchema.safeParse(await resp.json().catch(() => null));
	return parsed.success ? { ok: true, tokens: parsed.data } : { ok: false, reason: 'unavailable' };
}

export function refreshTokens(
	refresh: string,
	fetchFn: typeof fetch = fetch
): Promise<RefreshResult> {
	const key = hashOf(refresh);
	const existing = inflight.get(key);
	if (existing) return existing;

	const pending = callRefresh(refresh, fetchFn);
	inflight.set(key, pending);
	const cleanup = (result?: RefreshResult): void => {
		if (!result || (!result.ok && result.reason === 'unavailable')) {
			inflight.delete(key);
			return;
		}
		const timer = setTimeout(() => inflight.delete(key), GRACE_MS);
		timer.unref?.();
	};
	pending.then(cleanup, () => cleanup());
	return pending;
}

/**
 * Refresh tokens of sessions that just ended, by hash (never the token), for a minute. A request that
 * still holds one must not bring the session back (from the 10 s result cache, or from a refresh
 * Go answered after the end) nor replace the end's notice with its own: it repeats the end's notice
 * (kept with the entry), because the answer that carries it to the browser may be another one than
 * the end's own (the browser follows a navigation's redirect and drops the response of a cancelled
 * fetch). Per process, bounded: the oldest entry goes first once the cap is reached.
 */
const ENDED_MS = 60_000;
const ENDED_MAX = 1_000;
const ended = new Map<string, { until: number; notice: SigninNotice }>();

function rememberEnded(token: string, notice: SigninNotice): void {
	const now = Date.now();
	for (const [key, entry] of ended) {
		if (entry.until > now) break; // insertion order is expiry order: the rest is alive
		ended.delete(key);
	}
	const key = hashOf(token);
	ended.delete(key);
	while (ended.size >= ENDED_MAX) ended.delete(ended.keys().next().value as string);
	ended.set(key, { until: now + ENDED_MS, notice });
}

/** The notice of the end that holds this token, or undefined when the session has not ended. */
function endedNotice(token: string): SigninNotice | undefined {
	const entry = ended.get(hashOf(token));
	return entry !== undefined && entry.until > Date.now() ? entry.notice : undefined;
}

/**
 * Start a session from a login response. The one place login cookies are written. A parked company
 * choice belonged to the sign-in that just finished (or to someone else's): it never outlives it, and
 * neither does an operator scope or a held impersonation token (they rode on the last session).
 */
export function establishSession(
	cookies: Cookies,
	tokens: TokenPair,
	deviceHash?: string | null
): void {
	clearOperatorScope(cookies);
	clearImpersonation(cookies);
	setAuthCookies(cookies, tokens.access_token, tokens.refresh_token);
	setMustChangePassword(cookies, tokens.must_change_password === true);
	// The known browser (device.ts): a full sign-in's token overwrites this email's cookie; the session remembers
	// which email it was (the hash only). A company switch passes no hash and keeps the session's.
	// undefined: the same session continues (a company switch), its ref is renewed; null: a NEW session whose email is
	// unknown here (a choice whose parked ref failed its MAC), so a leftover ref is deleted, never carried over
	const ref = deviceHash === undefined ? readDeviceRef(cookies) : deviceHash;
	if (ref === null) clearDeviceRef(cookies);
	else if (ref !== undefined) setDeviceRef(cookies, ref);
	if (typeof deviceHash === 'string' && tokens.device_token !== undefined) {
		setDeviceToken(cookies, deviceHash, tokens.device_token);
	}
	clearSigninNotice(cookies);
	clearCompanyChoice(cookies);
}

/**
 * End a session that is OVER (Go refused the refresh token, or the person changed their password
 * and Go revoked every session): what sign-out clears, plus the one-word notice the sign-in page
 * shows once. The one place a session ends with a reason; a sign-out the person asked for sets none.
 */
export function endSession(cookies: Cookies, notice: SigninNotice): void {
	const current = cookies.get(REFRESH_COOKIE);
	if (current) rememberEnded(current, notice);
	clearAuthCookies(cookies);
	clearOperatorScope(cookies);
	setSigninNotice(cookies, notice);
}

/**
 * Go answers 401 for two different things: its authn middleware (expired or
 * invalid token — carries `WWW-Authenticate`, body `unauthenticated`) and
 * credential failures such as a wrong current password (no header). Only
 * the first means "refresh and retry"; refreshing on the second would
 * rotate the token family and replay the request for nothing. One rule,
 * used by goFetch and the /api proxy.
 */
export function isAuthExpired(resp: Response): boolean {
	return resp.status === 401 && resp.headers.has('www-authenticate');
}

export type SessionRefresh =
	| { ok: true; access: string }
	/** `none`: no refresh cookie · `rejected`: Go refused it (session ended) · `unavailable`: Go unreachable or failing. */
	| { ok: false; reason: 'none' | 'rejected' | 'unavailable' };

/**
 * Refresh using the request's cookies. A rejected refresh token ends the
 * session (all auth cookies and the operator scope are cleared, and the
 * sign-in notice says which of Go's reasons it was); an
 * unreachable Go API leaves the cookies alone so the next request can try
 * again. Callers use `reason` to tell "sign the user out" from "try again";
 * why Go refused reaches the browser only as the notice cookie.
 */
export async function refreshSession(
	cookies: Cookies,
	fetchFn: typeof fetch = fetch
): Promise<SessionRefresh> {
	const refresh = cookies.get(REFRESH_COOKIE);
	if (!refresh) return { ok: false, reason: 'none' };

	// A session that ended stays ended: the cookies go, the notice is the end's own (never this request's
	// own reading of Go's answer), and nothing from Go is written, checked before the call and again once
	// its answer is in.
	const stayEnded = (notice: SigninNotice): SessionRefresh => {
		clearAuthCookies(cookies);
		clearOperatorScope(cookies);
		setSigninNotice(cookies, notice);
		return { ok: false, reason: 'rejected' };
	};
	const before = endedNotice(refresh);
	if (before) return stayEnded(before);

	const result = await refreshTokens(refresh, fetchFn);
	const after =
		endedNotice(refresh) ?? (result.ok ? endedNotice(result.tokens.refresh_token) : undefined);
	if (after) return stayEnded(after);
	if (result.ok) {
		setAuthCookies(cookies, result.tokens.access_token, result.tokens.refresh_token, {
			keepCsrf: true
		});
		// the ref lives with the session cookies: renewed with them, so it never lapses under a live session
		const ref = readDeviceRef(cookies);
		if (ref !== undefined) setDeviceRef(cookies, ref);
		// Go's refresh body says whether the password must change, like the login body: follow it, so
		// the gate appears when an admin reset the password meanwhile and lifts when it no longer
		// applies. A body without the field keeps what the session had. Setting it also renews the
		// cookie: the refresh cookie rolls for 14 days on every refresh, and a gate set once at login
		// would lapse 14 days later. Nothing is written for a session that has no gate and needs none.
		const had = mustChangePassword(cookies);
		const flagged = result.tokens.must_change_password ?? had;
		if (flagged || had) setMustChangePassword(cookies, flagged);
		return { ok: true, access: result.tokens.access_token };
	}
	if (result.reason === 'rejected') endSession(cookies, result.why);
	return { ok: false, reason: result.reason };
}

const stepUpSchema = z.object({ access_token: z.string().min(1) });

/** `response`: what to answer the browser with when the step-up did not happen (Go's refusal as it is). */
export type StepUpOutcome = { ok: true } | { ok: false; response: Response };

/**
 * The second factor of a session already signed in (`/v1/auth/step-up`): the person's own token and the
 * known-browser token go to Go, and a new access cookie replaces the old one. A wrong code is Go's 403, answered
 * as it is and never replayed; only the Bearer challenge of an expired token is refreshed and asked once more.
 * Throws when Go cannot be reached.
 */
export async function stepUp(
	cookies: Cookies,
	code: string,
	fetchFn: typeof fetch = fetch
): Promise<StepUpOutcome> {
	const ask = (access: string): Promise<Response> =>
		goAuthFetch(
			'/v1/auth/step-up',
			{
				body: { code },
				headers: {
					authorization: `Bearer ${access}`,
					...deviceHeaders(cookies, readDeviceRef(cookies))
				}
			},
			fetchFn
		);
	let resp = await ask(cookies.get(ACCESS_COOKIE()) ?? '');
	if (isAuthExpired(resp)) {
		const renewed = await refreshSession(cookies, fetchFn);
		if (!renewed.ok) {
			return {
				ok: false,
				response:
					renewed.reason === 'unavailable'
						? jsonError(503, 'refresh_unavailable', SESSION_RENEWAL_FAILED_MESSAGE)
						: jsonError(401, SESSION_EXPIRED_CODE, 'Your session has expired')
			};
		}
		resp = await ask(renewed.access);
	}
	if (resp.ok) {
		const parsed = stepUpSchema.safeParse(await resp.json().catch(() => null));
		if (!parsed.success) {
			return {
				ok: false,
				response: jsonError(502, 'upstream_unavailable', 'The service sent an unreadable answer')
			};
		}
		setAccessCookie(cookies, parsed.data.access_token);
		return { ok: true };
	}
	// Go's refusal is problem+json: pass its type through
	const headers = new Headers({
		'content-type': resp.headers.get('content-type') ?? 'application/json',
		'cache-control': 'no-store'
	});
	const retryAfter = resp.headers.get('retry-after');
	if (retryAfter !== null) headers.set('retry-after', retryAfter);
	return { ok: false, response: new Response(await resp.text(), { status: resp.status, headers }) };
}

/**
 * For loads that found no access cookie: if the hook's refresh could not reach
 * Go, the session is not known to be over, so answer 503 (cookies kept, a
 * reload retries) instead of sending the user to /signin.
 */
export function assertRefreshReachable(locals: Pick<App.Locals, 'refreshOutcome'>): void {
	if (locals.refreshOutcome === 'unavailable') error(503, 'Service temporarily unavailable');
}
