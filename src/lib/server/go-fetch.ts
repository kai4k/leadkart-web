/**
 * Server-side Go API helper for SvelteKit `+page.server.ts` load
 * functions and form actions.
 *
 * The BFF proxy at `/api/[...path]/+server.ts` handles browser-side
 * calls: cookie → Bearer + CSRF gate + 401 refresh + tenant header.
 *
 * Form actions and load functions run server-side already; this helper
 * lets them call Go directly with the same auth model (cookie → Bearer)
 * without re-entering the proxy. It also auto-injects the operator
 * scope (X-Tenant-Id, and the operator's X-Tenant-Scope-Reason) when
 * present so settings/tenant routes work correctly inside /operator/scope/*.
 * While an impersonation session is held it sends the session's scoped token
 * for the routes `bearerFor` names, never beside X-Tenant-Id (impersonation.ts),
 * and the helpers that end a session at Go live here (impersonation.ts cannot
 * import goFetch: cycle).
 *
 * Per CLAUDE.md rule 6 + the BFF cookie-auth ADR.
 */
import { error, redirect, type Cookies, type RequestEvent } from '@sveltejs/kit';
import { getRequestEvent } from '$app/server';
import { z } from 'zod';
import {
	flattenFieldErrors,
	SESSION_RENEWAL_FAILED_MESSAGE,
	type ApiErrorBody
} from '../api/api-errors.ts';
import { isAuthExpired, refreshSession } from './auth-refresh.ts';
import { config } from './config.ts';
import { currentClientAddress, FORWARDED_FOR_HEADER, setClientAddress } from './client-address.ts';
import {
	ACCESS_COOKIE,
	clearImpersonation,
	REFRESH_COOKIE,
	sessionRenewalPending
} from './cookies.ts';
import { SCOPE_CHANGED_CODE, SCOPE_CHANGED_MESSAGE } from '../api/scope-header.ts';
import { decodeJwtPrincipal } from '../api/jwt.ts';
import { bearerFor, readImpersonation, sendsOperatorScope } from './impersonation.ts';
import { jsonError } from './json-error-response.ts';
import { upstreamStatus, upstreamTimeout } from './proxy.ts';
import { clearOperatorScope, readOperatorScope } from './scope.ts';
import { CORRELATION_HEADER, currentCorrelationId, currentRouteId } from './correlation.ts';
import { log } from './log.ts';

/**
 * The only headers a caller of `goFetch` may choose. Everything else on the outgoing request is set
 * here from what the BFF knows (authorization from the access cookie, the tenant scope, the client
 * address): an allowlist, so a header the browser influenced (authorization, x-tenant-id,
 * x-tenant-scope-reason, cookie,
 * forwarding headers, a command id, anything not yet invented) can never reach Go through a caller.
 */
const CALLER_HEADERS: ReadonlySet<string> = new Set(['content-type', 'accept']);

/**
 * A Go answer of 500 or more is one warn line: the request's correlation id (Go logs the same), its route id, the method,
 * Go's status and how long Go took. Never the path (it may carry a record's id) or a body.
 */
function logUpstreamFailure(resp: Response, method: string, sentAt: number): void {
	if (resp.status < 500) return;
	log('warn', 'upstream 5xx', {
		correlation_id: currentCorrelationId(),
		route: currentRouteId(),
		method,
		upstream_status: resp.status,
		duration_ms: Date.now() - sentAt
	});
}

/** Go could not be reached or did not answer in time: one warn line with the id, the route id and 502 / 504. */
function logUnreachable(err: unknown, method: string, sentAt: number): void {
	log('warn', 'upstream unreachable', {
		correlation_id: currentCorrelationId(),
		route: currentRouteId(),
		method,
		status: upstreamStatus(err),
		duration_ms: Date.now() - sentAt
	});
}

/**
 * A read: when Go refused the held session's token, the render starts over as the operator (303 to the same URL). The
 * only methods `asOperator` may carry.
 */
const SAFE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD']);

export interface GoRequestInit extends Omit<RequestInit, 'headers' | 'body'> {
	headers?: Record<string, string>;
	/** String only: the request is replayed after a refresh, so a stream body is not allowed. */
	body?: string;
	/** When true (default): no access cookie → redirect(303, '/signin'), or 503 when a refresh cookie is still there (the refresh could not reach Go). */
	requireAuth?: boolean;
	/** When false, ignore the operator scope cookie (no X-Tenant-Id, no fail-closed redirect). Default true. */
	scoped?: boolean;
	/**
	 * When true, the operator's own token even while an impersonation session is held: the BFF's own reads about the
	 * OPERATOR (the scope entry's permission check and lookup), never a choice the browser makes. Reads only (GET, HEAD):
	 * with any other method goFetch throws, so no write can go out as the operator on a route the session owns.
	 * Default false.
	 */
	asOperator?: boolean;
}

/**
 * Call Go from a server-side context (load or action handler).
 *
 *   const resp = await goFetch(cookies, '/v1/users/abc', { method: 'GET' });
 *
 * The path MUST start with `/v1/` (the Go API root). Auth + scope
 * headers are injected automatically. The caller handles non-2xx
 * responses. An expiry 401 from Go (see `isAuthExpired`) triggers one silent refresh + one retry with the
 * new Bearer; every body passed here is a string/undefined, so replay is safe.
 */
export async function goFetch(
	cookies: Cookies,
	path: string,
	init: GoRequestInit = {}
): Promise<Response> {
	if (init.asOperator === true && !SAFE_METHODS.has(init.method ?? 'GET')) {
		throw new Error(`goFetch: asOperator is for reads, not ${init.method}`);
	}
	const access = cookies.get(ACCESS_COOKIE());
	if (!access && init.requireAuth !== false) {
		// The hook refreshes an expired access cookie before any action runs. A refresh cookie that is
		// STILL here means that refresh could not reach Go (a rejected one clears it), so the session
		// is not over: 503 keeps the user's form, /signin would throw it away.
		if (sessionRenewalPending(cookies)) throw error(503, SESSION_RENEWAL_FAILED_MESSAGE);
		throw redirect(303, '/signin');
	}

	const headers: Record<string, string> = { accept: 'application/json' };
	for (const [name, value] of Object.entries(init.headers ?? {})) {
		if (CALLER_HEADERS.has(name.toLowerCase())) headers[name.toLowerCase()] = value;
	}
	// The request's correlation id (correlation.ts): Go logs the same id, the join between the two logs.
	const correlationId = currentCorrelationId();
	if (correlationId !== undefined) headers[CORRELATION_HEADER] = correlationId;

	// Where the call came from is the BFF's to say (see client-address.ts): the one address of the
	// request being served.
	const address = currentClientAddress();
	if (address !== undefined) headers[FORWARDED_FOR_HEADER] = address;

	// Fail closed: a present-but-invalid scope cookie must never silently run
	// the call in the operator's home tenant.
	// The impersonation sessions are the operator's own, platform-wide: never under a company's scope.
	const scope =
		init.scoped === false || !sendsOperatorScope(path)
			? { state: 'none' as const }
			: readOperatorScope(cookies);
	if (scope.state === 'invalid') {
		clearOperatorScope(cookies);
		throw redirect(303, '/operator/tenants');
	}
	// The scope headers go only with the operator's own token: the scoped token of a held impersonation session
	// already names its company (and the two cookies are exclusive anyway).
	const tenantHeaders: Record<string, string> = {};
	if (scope.state === 'valid') {
		tenantHeaders['x-tenant-id'] = scope.scope.id;
		// ADR 0076 P3: why the operator is in this company. From the signed cookie only (a caller's own
		// header was dropped by the allowlist above), checked printable ASCII when it was signed and read.
		// None for the operator's own company: Go asks no reason there, so no header is sent.
		if (scope.reason !== null) tenantHeaders['x-tenant-scope-reason'] = scope.reason;
	}

	if (init.body && !headers['content-type']) {
		headers['content-type'] = 'application/json';
	}

	// Redirects are never followed (a 3xx reaches the caller as a non-2xx) and
	// the timeout bounds time-to-first-byte only.
	const send = async (token: string | undefined, asCompany = false): Promise<Response> => {
		const timeout = upstreamTimeout(init.signal ?? undefined, config.UPSTREAM_TIMEOUT_MS);
		const sentAt = Date.now();
		try {
			// An explicit set of fields, never `...init`: nothing a caller adds to the init reaches fetch.
			const resp = await fetch(`${config.GO_API_URL}/api${path}`, {
				method: init.method,
				body: init.body,
				redirect: 'manual',
				signal: timeout.signal,
				headers: {
					...headers,
					...(asCompany ? {} : tenantHeaders),
					...(token ? { authorization: `Bearer ${token}` } : {})
				}
			});
			logUpstreamFailure(resp, init.method ?? 'GET', sentAt);
			return resp;
		} catch (err) {
			// No answer at all (Go down, too slow, the connection refused): the one line support finds by the reference.
			// The caller's own abort (the browser left) is not an outage.
			if (!init.signal?.aborted) logUnreachable(err, init.method ?? 'GET', sentAt);
			throw err;
		} finally {
			// Headers in (or the call failed): stop the clock either way.
			timeout.headersReceived();
		}
	};

	// A held impersonation session acts as the company on the routes bearerFor names. Go refuses its token once the
	// session ended or expired (401 stale_token; any 401 to it, a challenge or not): the token goes and is never
	// refreshed (Go mints no refresh token for it) or replayed as the operator. The loads of one render run in
	// parallel, so a replay could put the operator's data under the company's banner: a read starts the render over
	// as the operator instead (303 to the same URL), a write is answered as the proxy answers it (409 scope_changed).
	// A 401 without the challenge (an audience or actor mismatch) may leave the session live at Go: it is ended too,
	// since the BFF never drops a live session's token without ending the session.
	const held = access && init.asOperator !== true ? readImpersonation(cookies) : null;
	if (held !== null && bearerFor(path) === 'impersonation') {
		const asCompany = await send(held.token, true);
		if (asCompany.status !== 401) return asCompany;
		clearImpersonation(cookies);
		await asCompany.body?.cancel();
		if (!isAuthExpired(asCompany)) await endImpersonationSession(cookies, held.sessionId);
		if (SAFE_METHODS.has(init.method ?? 'GET')) throw redirect(303, currentPageUrl());
		return jsonError(409, SCOPE_CHANGED_CODE, SCOPE_CHANGED_MESSAGE);
	}

	const resp = await send(access);
	if (!access || !isAuthExpired(resp)) return resp;

	const renewed = await refreshSession(cookies);
	if (renewed.ok) {
		await resp.body?.cancel();
		return send(renewed.access);
	}
	if (renewed.reason === 'unavailable') {
		// The session is fine, Go is not: callers must not read this 401 as "signed out".
		await resp.body?.cancel();
		throw error(503, SESSION_RENEWAL_FAILED_MESSAGE);
	}
	// Refresh token rejected (cookies cleared): the session is over.
	if (!cookies.get(REFRESH_COOKIE) && init.requireAuth !== false) {
		throw redirect(303, '/signin');
	}
	return resp;
}

/**
 * The page being rendered (path and query), to start its render over; `/` outside a request. Inside a form action the
 * query also names the action (`?/save`): those keys go, so the render starts over on the page, not the action.
 */
function currentPageUrl(): string {
	try {
		const { url } = getRequestEvent();
		const query = new URLSearchParams(url.search);
		const actions = [...query.keys()].filter((key) => key.startsWith('/'));
		if (actions.length === 0) return `${url.pathname}${url.search}`;
		for (const key of actions) query.delete(key);
		const rest = query.toString();
		return rest === '' ? url.pathname : `${url.pathname}?${rest}`;
	} catch {
		return '/';
	}
}

const SESSIONS_PATH = '/v1/platform/impersonation/sessions';

/**
 * End one impersonation session at Go: a DELETE with the operator's own token (the session routes are the operator's:
 * `bearerFor` answers `own`; Go's DELETE is idempotent and needs only the platform permission), never beside the
 * operator scope. Best effort: a session Go cannot end now ends by its
 * own expiry, so nothing here throws.
 */
export async function endImpersonationSession(cookies: Cookies, sessionId: string): Promise<void> {
	try {
		const resp = await goFetch(cookies, `${SESSIONS_PATH}/${encodeURIComponent(sessionId)}`, {
			method: 'DELETE',
			scoped: false,
			requireAuth: false
		});
		discardGoBody(resp);
	} catch {
		// best effort
	}
}

/**
 * Let go of the held session and end it at Go (the scope entry, sign-out): the BFF never drops a live session's
 * token without ending the session, which would otherwise keep company-admin authority until its expiry (up to 4 h).
 */
export async function endHeldImpersonation(cookies: Cookies): Promise<void> {
	const held = readImpersonation(cookies);
	clearImpersonation(cookies);
	if (held !== null) await endImpersonationSession(cookies, held.sessionId);
}

const createRequestSchema = z.object({ target_tenant_id: z.string().min(1) });
const listedSessionsSchema = z.object({
	sessions: z.array(
		z.object({
			session_id: z.string(),
			operator_id: z.string(),
			target_tenant_id: z.string(),
			created_at: z.string()
		})
	)
});
/** Clock skew allowed between the BFF and Go when matching a session to the create that may have opened it. */
const CREATE_SKEW_MS = 60_000;

/**
 * A create that got no answer (Go too slow, the connection lost) may still have opened a session nobody holds: end
 * the sessions THIS operator opened on that company since the call went out (`since`, less a minute of clock skew).
 * `requestBody` is the create's own body. Best effort, never throws.
 */
export async function endSessionsJustOpened(
	cookies: Cookies,
	requestBody: string,
	since: number
): Promise<void> {
	try {
		const request = createRequestSchema.safeParse(JSON.parse(requestBody));
		const access = cookies.get(ACCESS_COOKIE());
		if (!request.success || !access) return;
		const operator = decodeJwtPrincipal(access).personId;
		const resp = await goFetch(cookies, SESSIONS_PATH, { scoped: false, requireAuth: false });
		const listed = listedSessionsSchema.safeParse(await resp.json().catch(() => null));
		if (!listed.success) return;
		const opened = listed.data.sessions.filter(
			(s) =>
				s.operator_id === operator &&
				s.target_tenant_id === request.data.target_tenant_id &&
				Date.parse(s.created_at) >= since - CREATE_SKEW_MS
		);
		for (const session of opened) await endImpersonationSession(cookies, session.session_id);
	} catch {
		// best effort
	}
}

// The pre-login / refresh call lives in proxy.ts (auth-refresh.ts cannot import this module: cycle).
export { goAuthFetch } from './proxy.ts';

/**
 * Status to report for a non-2xx Go response via `error()` / `fail()`.
 * goFetch never follows redirects, so a 3xx reaches callers; Kit accepts only
 * 4xx/5xx there, and a Go redirect is a bad gateway answer anyway: 502.
 */
export function goErrorStatus(resp: Response): number {
	return resp.status >= 400 ? resp.status : 502;
}

/**
 * Drop the body of a Go answer nobody reads (a refusal the caller maps from its status alone): left unread it holds
 * the connection until garbage collection. Nothing waits for it, and a cancel that fails must not change what Go said.
 */
export function discardGoBody(resp: Response): void {
	void resp.body?.cancel().catch(() => {});
}

/** Parse a Go JSON response. Returns `null` on 204 / empty bodies. */
export async function readGoJson<T>(resp: Response): Promise<T | null> {
	if (resp.status === 204) return null;
	const text = await resp.text();
	if (text.length === 0) return null;
	return JSON.parse(text) as T;
}

/**
 * Go's error envelope (`error` is the code; `errors` the field map). One type
 * for the browser client and the server actions: see `ApiErrorBody`.
 */
export type GoErrorBody = ApiErrorBody;

/** Returns `{}` on empty or unparseable bodies so callers can safely destructure. */
export async function readGoError(resp: Response): Promise<GoErrorBody> {
	try {
		const text = await resp.text();
		if (text.length === 0) return {};
		const parsed: unknown = JSON.parse(text);
		return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
			? (parsed as GoErrorBody)
			: {};
	} catch {
		return {};
	}
}

/**
 * A failed Go answer as an action's `fail()` input: the status and Go's per-field messages (for the
 * form fields). Go's own banner text never leaves here; the banner is the status class's i18n key
 * (`failFromGo`).
 */
export async function readGoFailure(
	resp: Response
): Promise<{ status: number; fields: Record<string, string>; code: string | undefined }> {
	const body = await readGoError(resp);
	const code = typeof body.error === 'string' && body.error !== '' ? body.error : undefined;
	return { status: goErrorStatus(resp), fields: flattenGoErrors(body), code };
}

/** Go's `errors: { field: [msg] }` as a flat `{ field: msg }` for `fail(422, { errors })`. */
export function flattenGoErrors(body: GoErrorBody): Record<string, string> {
	return flattenFieldErrors(body.errors);
}

/**
 * The one Go call with no session: the public share link (`/d/<token>`). No cookie is read, so no Authorization or
 * tenant header can travel; only the client address, which Go rate-limits the route by. Throws when Go does not answer.
 */
export async function fetchSharedDocument(
	token: string,
	event: Pick<RequestEvent, 'request' | 'getClientAddress'>
): Promise<Response> {
	const headers = new Headers();
	setClientAddress(headers, () => event.getClientAddress(), event.request);
	const timeout = upstreamTimeout(event.request.signal, config.UPSTREAM_TIMEOUT_MS);
	try {
		return await fetch(`${config.GO_API_URL}/api/v1/shared-documents/${token}`, {
			redirect: 'manual',
			signal: timeout.signal,
			headers
		});
	} finally {
		timeout.headersReceived();
	}
}
