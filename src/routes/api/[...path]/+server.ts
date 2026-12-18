/**
 * BFF transparent proxy — catches all browser API calls at /api/[...path]
 * and forwards them to the Go backend with a Bearer token extracted from
 * the httpOnly __Host-lk_access cookie.
 *
 * Responsibilities:
 *   1. CSRF validation on mutating methods (POST/PUT/PATCH/DELETE) via
 *      assertCsrf (constant-time comparison); a request with no session cookie at all
 *      is answered 401 session_expired first (the session is over, not the token stale).
 *   2. Bearer token injection for server-to-server calls to Go.
 *   3. Operator scope: auto-inject X-Tenant-Id and X-Tenant-Scope-Reason
 *      (ADR 0076 P3; none for the operator's own company) from the lk_op_tenant
 *      cookie when present. The browser NEVER ships either header — the BFF is
 *      the only writer.
 *   4. Transparent 401 → refresh → retry (once).
 *   5. Path validation (buildUpstreamUrl): only plain /api/v1/... paths
 *      reach Go; token-issuing endpoints are blocked, and the
 *      impersonation-start response is scrubbed of token fields.
 *   6. Header allowlists both ways, upstream timeout, streamed responses.
 *   7. Fail closed on an invalid operator-scope cookie (409 scope_invalid).
 *   8. Every call carries the context fingerprint of the page that made it
 *      (x-lk-scope-context); a mismatch with the cookie, or none, is a 409
 *      scope_changed BEFORE Go is called, so a tab never writes into (or reads
 *      from) a tenant it is not showing.
 *   9. Impersonation (ADR 0045, BFF_API_CHANGES 3): the create answer's scoped token
 *      is held in the lk_imp cookie (the operator scope cookie goes: the two are
 *      exclusive) and the answer carries the new context fingerprint; while it is
 *      held, the routes bearerFor names go out with it and never with X-Tenant-Id;
 *      a successful DELETE of the held session drops it and answers the new
 *      fingerprint; any Go 401 to it (stale_token) drops it, is never refreshed or
 *      replayed, and answers 409 scope_changed: the page showed the session, and no
 *      call of that page may go out as the operator instead; a 401 without the
 *      challenge (the session may still be live at Go) also ends it, best effort,
 *      with the operator's token. One session at a time
 *      (a create while one is held is 409 impersonation_active, before Go), and
 *      none is left open unheld: a create answer that cannot be held, or a create
 *      with no answer, ends what Go opened (best effort, the operator's token). The
 *      session calls never carry the operator scope (sendsOperatorScope).
 *  10. Body caps (#lib/server/body-limits.ts, the one table): before a body is read, an upload path needs a
 *      Content-Length (411) within its cap (413 file_too_large) and its body streams to Go unbuffered, so it is
 *      never replayed after a refresh (503 upload_not_replayed: the browser sends it again); every other body is
 *      read once, capped at 1 MiB (413 body_too_large), as adapter-node's own limit is the largest upload's.
 *      An upload goes out with its verified Content-Length and is counted on the way (uploadTransfer): a body that
 *      is not that length is cut (400 body_length_mismatch). Its clocks are its own: while it sends, no byte for
 *      30 s ends it (408 upload_stalled), with no total budget; once sent, Go has the path's time to first byte.
 *      A streamed answer has the same idle limit once its headers are in (idleBoundedBody): no byte from Go for
 *      30 s ends the stream, a long export that keeps sending is never cut.
 *
 * The browser never reads a JWT, never knows the active tenant UUID,
 * never sees a slug in a URL path it didn't choose to type. The proxy
 * is the only code that touches raw token values OR operator scope state.
 *
 * Per ADR: docs/superpowers/specs/2026-05-20-bff-cookie-auth-adr.md
 */

import type { RequestEvent } from './$types';
import { config } from '#lib/server/config.ts';
import {
	ACCESS_COOKIE,
	clearImpersonation,
	sessionEnded,
	sessionRenewalPending
} from '#lib/server/cookies.ts';
import { isAuthExpired, refreshSession } from '#lib/server/auth-refresh.ts';
import { SESSION_EXPIRED_CODE, SESSION_RENEWAL_FAILED_MESSAGE } from '#lib/api/errors.ts';
import {
	SCOPE_CHANGED_CODE,
	SCOPE_CHANGED_MESSAGE,
	SCOPE_EXPIRED_MESSAGE,
	SESSION_RENEWED_HEADER
} from '#lib/api/scope-header.ts';
import { clearOperatorScope, readOperatorScope, scopeFingerprint } from '#lib/server/scope.ts';
import {
	bearerFor,
	endsHeldSession,
	holdImpersonation,
	readImpersonation,
	sendsOperatorScope,
	sessionIdOf
} from '#lib/server/impersonation.ts';
import { endImpersonationSession, endSessionsJustOpened } from '#lib/server/go.ts';
import { pageShowsCurrentContext } from '#lib/server/scope-context.ts';
import { assertCsrf } from '#lib/server/csrf.ts';
import { deviceHeaders, readDeviceRef, readsDeviceToken } from '#lib/server/device.ts';
import { setClientAddress } from '#lib/server/client-address.ts';
import { forwardedCommandId } from '#lib/server/command-id.ts';
import { jsonError, upstreamJsonError } from '#lib/server/http.ts';
import { log } from '#lib/server/log.ts';
import {
	bodySizeRefusal,
	bodyTooLarge,
	DEFAULT_BODY_LIMIT,
	declaredLength,
	readBodyCapped,
	UPLOAD_IDLE_MS,
	uploadLimit
} from '#lib/server/body-limits.ts';
import {
	buildUpstreamUrl,
	isTokenEndpoint,
	pickResponseHeaders,
	idleBoundedBody,
	scrubsTokens,
	stripTokenFields,
	upstreamStatus,
	upstreamTimeout,
	uploadTransfer,
	type UploadTransfer
} from '#lib/server/proxy.ts';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const NULL_BODY_STATUSES = new Set([204, 205, 304]);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
/** A 3xx is relayed only for reads: a 307/308 on a mutation would make the browser replay it elsewhere. */
const REDIRECTABLE_METHODS = new Set(['GET', 'HEAD']);

/** 504/502 for a failed upstream call: one log line with the correlation id, never the path, query, headers or body. */
function upstreamErrorResponse(
	err: unknown,
	method: string,
	correlationId: string | undefined,
	sentAt: number
): Response {
	log('warn', 'upstream unreachable', {
		correlation_id: correlationId,
		route: 'api/[...path]',
		method,
		status: upstreamStatus(err),
		duration_ms: Date.now() - sentAt
	});
	return upstreamJsonError(err);
}

/** Requests whose session the proxy renewed itself (a stale token refreshed, then the call replayed). */
const renewedHere = new WeakSet<RequestEvent>();

/** `proxy`, plus the signal that the caller's session was renewed (here, or by the hook before this ran). */
async function proxyWithRenewalSignal(event: RequestEvent): Promise<Response> {
	const response = await proxy(event);
	if (renewedHere.has(event) || event.locals?.refreshOutcome === 'renewed') {
		response.headers.set(SESSION_RENEWED_HEADER, '1');
	}
	return response;
}

async function proxy(
	event: RequestEvent,
	attempt = 1,
	bufferedBody?: ArrayBuffer
): Promise<Response> {
	const { cookies, request, params } = event;
	const path = params.path;

	if (MUTATING.has(request.method)) {
		// An ended session first: a rejected refresh deleted lk_csrf with the session cookies, so the
		// next save would otherwise read "CSRF token out of date, reload" instead of "signed out". With
		// any session cookie present CSRF still runs before anything else.
		if (sessionEnded(cookies))
			return jsonError(401, SESSION_EXPIRED_CODE, 'Your session has expired');
		const csrfFail = assertCsrf(event);
		if (csrfFail) return csrfFail;
	}

	if (isTokenEndpoint(path)) return jsonError(404, 'not_found', 'Not found');
	// The body's size against the path's cap, before anything reads it (body-limits.ts).
	const sizeRefused = bodySizeRefusal(request.method, path, request.headers);
	if (sizeRefused) return sizeRefused;

	const upstreamUrl = buildUpstreamUrl(config.GO_API_URL, path, new URL(request.url).search);
	if (!upstreamUrl) return jsonError(400, 'invalid_path', 'Invalid API path');

	// The SESSION is decided first: without an access cookie there is no caller to bind a context
	// to, so a scope answer would be a wrong one (and would throw the operator out of a context over
	// a Go blip). The hook already tried to renew an expired token: a refresh cookie that is still
	// here means Go could not be reached (a rejected refresh clears it) -> 503, keep the session;
	// otherwise the session is over.
	const access = cookies.get(ACCESS_COOKIE());
	if (!access) {
		if (sessionRenewalPending(cookies))
			return jsonError(503, 'refresh_unavailable', SESSION_RENEWAL_FAILED_MESSAGE);
		return jsonError(401, SESSION_EXPIRED_CODE, 'Your session has expired');
	}
	// The Bearer is the BFF's choice alone, from its cookies and the route: the held impersonation session's scoped
	// token for the routes bearerFor names, else the operator's own. Nothing the browser sends takes part.
	const held = readImpersonation(cookies);
	const asCompany = held !== null && bearerFor(path) === 'impersonation';
	const upstreamHeaders = new Headers({ accept: 'application/json' });
	upstreamHeaders.set('authorization', `Bearer ${asCompany ? held.token : access}`);
	const contentType = request.headers.get('content-type');
	if (contentType) upstreamHeaders.set('content-type', contentType);
	// The request's correlation id (set first in the handle sequence; Go logs the same id): the BFF's own, never a
	// value the browser sent (the headers are built from scratch).
	const correlationId = event.locals?.correlationId;
	if (correlationId) upstreamHeaders.set('x-correlation-id', correlationId);

	// Operator scope is trusted only from the signed cookie. Any
	// X-Tenant-Id or X-Tenant-Scope-Reason sent by the browser is ignored:
	// the headers above are built from scratch. Fail closed: an invalid cookie never runs in the
	// operator's home tenant. The invalid cookie is NOT cleared, so every later
	// call keeps getting 409 until the user exits scope or selects a tenant again.
	// The cookie is shared by every tab: the call also has to come from a page
	// that shows the context the cookie names now (a tab that is behind is told
	// to reload, and nothing reaches Go). Reads included: the wrong tenant's
	// data under the wrong label is as wrong as a write.
	const scope = readOperatorScope(cookies);
	if (scope.state === 'invalid') return jsonError(409, 'scope_invalid', SCOPE_EXPIRED_MESSAGE);
	if (!pageShowsCurrentContext(request.headers, scope, cookies)) {
		return jsonError(409, SCOPE_CHANGED_CODE, SCOPE_CHANGED_MESSAGE);
	}
	// One session at a time: a second create would replace the held token and leave its session open at Go.
	const opensSession = scrubsTokens(request.method, path);
	if (opensSession && held !== null) {
		return jsonError(409, 'impersonation_active', 'End the current impersonation session first');
	}
	// Never beside the scoped token: the session already names its company (the two cookies are exclusive anyway).
	// Nor on the session calls: they are the operator's own, platform-wide.
	if (scope.state === 'valid' && !asCompany && sendsOperatorScope(path)) {
		upstreamHeaders.set('x-tenant-id', scope.scope.id);
		// ADR 0076 P3: Go refuses a foreign X-Tenant-Id without the operator's reason and records it
		// with the request. Same source as the tenant: the signed cookie, never the browser; the value
		// was checked printable ASCII (no CR/LF) when it was signed and again when it was read. The
		// operator's own company carries none (null): Go asks no reason there, so no header is sent.
		if (scope.reason !== null) upstreamHeaders.set('x-tenant-scope-reason', scope.reason);
	}
	// The known browser (F7): the routes that read it get the cookie of the session's email, from the BFF's own
	// cookies; a browser-sent x-device-token is dropped like every header (the headers above are built from scratch).
	// Never while impersonating: the call is the impersonated person's and the operator's own token can never count there.
	if (!asCompany && readsDeviceToken(request.method, path)) {
		for (const [name, value] of Object.entries(deviceHeaders(cookies, readDeviceRef(cookies)))) {
			upstreamHeaders.set(name, value);
		}
	}
	// Whose call this is, for Go's per-address limits: the one address of this request. Nothing the
	// browser sent (x-forwarded-for, forwarded, x-real-ip) is ever copied: the headers above are built
	// from scratch.
	setClientAddress(upstreamHeaders, () => event.getClientAddress(), event.request);
	// The idempotency key of a bulk import chunk (a POST to a path ending /bulk or /bulk/retry), of one of the
	// leads' bulk changes, or of a money write forwardedCommandId names, and only a UUID (Go scopes its replay to
	// this verified caller). Every other route still drops x-command-id: a replayed 2xx elsewhere could show
	// a temporary password twice.
	const commandId = forwardedCommandId(request.method, path, request.headers);
	if (commandId) upstreamHeaders.set('x-command-id', commandId);

	// An upload streams straight to Go (its length was checked against its cap above): never buffered, so never
	// replayed, and counted on the way to the Content-Length Go is told. Every other body is buffered once, at most
	// 1 MiB, so the request can be replayed after a refresh.
	const limit = uploadLimit(request.method, path);
	const length = declaredLength(request.headers);
	let transfer: UploadTransfer | null = null;
	if (limit && length !== undefined && request.body) {
		upstreamHeaders.set('content-length', String(length));
		transfer = uploadTransfer(request.body, request.signal, {
			length,
			idleMs: UPLOAD_IDLE_MS,
			ttfbMs: limit.ttfbMs
		});
	}
	const upload = transfer?.body ?? null;
	let body: ArrayBuffer | undefined;
	if (limit === undefined && MUTATING.has(request.method)) {
		const read = bufferedBody ?? (await readBodyCapped(request, DEFAULT_BODY_LIMIT));
		if (read === null) return bodyTooLarge();
		body = read;
	}

	// Redirects are never followed: a 3xx from Go must not make the BFF fetch
	// another host with the tenant header attached. An upload keeps its own clocks (uploadTransfer).
	const timeout = transfer ?? upstreamTimeout(request.signal, config.UPSTREAM_TIMEOUT_MS);
	const sentAt = Date.now();
	let upstream: Response;
	try {
		upstream = await fetch(upstreamUrl, {
			method: request.method,
			headers: upstreamHeaders,
			body: upload ?? body ?? null,
			redirect: 'manual',
			signal: timeout.signal,
			// a stream body goes out as it arrives (Node's fetch needs this for one)
			...(upload ? { duplex: 'half' } : {})
		} as RequestInit);
	} catch (err) {
		// A create with no answer may still have opened a session nobody holds: end it (best effort).
		if (opensSession && body) {
			await endSessionsJustOpened(cookies, new TextDecoder().decode(body), sentAt);
		}
		// The browser went away: nothing to report and nobody to answer.
		if (request.signal.aborted) return new Response(null, { status: 499 });
		// The upload itself failed, not Go: its body was not its declared length, or it stopped sending.
		const failed = transfer?.failure();
		if (failed === 'length_mismatch') {
			return jsonError(400, 'body_length_mismatch', 'The body is not the length it declared');
		}
		if (failed === 'stalled') {
			return jsonError(408, 'upload_stalled', 'The upload stopped sending');
		}
		return upstreamErrorResponse(err, request.method, correlationId, sentAt);
	} finally {
		// Headers in (or the call failed): stop the clock either way.
		timeout.headersReceived();
	}
	// Go failed: one line with the id, the method, Go's status and the time it took. Never the path (it may carry a
	// business record's id), the query or a body.
	if (upstream.status >= 500) {
		log('warn', 'upstream 5xx', {
			correlation_id: correlationId,
			route: 'api/[...path]',
			method: request.method,
			upstream_status: upstream.status,
			duration_ms: Date.now() - sentAt
		});
	}

	if (asCompany && upstream.status === 401) {
		// The scoped token is refused (Go: stale_token once the session ended or expired; any 401, a challenge or
		// not): drop it, and never refresh it (Go mints no refresh token for a session). The page showed the
		// session, so the call is not replayed as the operator: 409 scope_changed resets the tab, which reloads as
		// the operator. stale_token (the Bearer challenge) means Go already ended the session; a 401 without it (an
		// audience or actor mismatch) may not: the session is ended too (best effort, one idempotent DELETE as the
		// operator), since a live session's token is never dropped without ending the session.
		clearImpersonation(cookies);
		await upstream.body?.cancel();
		if (!isAuthExpired(upstream)) await endImpersonationSession(cookies, held.sessionId);
		return jsonError(409, SCOPE_CHANGED_CODE, SCOPE_CHANGED_MESSAGE);
	}
	if (isAuthExpired(upstream)) {
		if (attempt === 1) {
			const refreshed = await refreshSession(cookies);
			if (refreshed.ok) {
				renewedHere.add(event);
				await upstream.body?.cancel();
				// A streamed upload is gone: the session is renewed and the browser sends the file again.
				if (upload) {
					return jsonError(
						503,
						'upload_not_replayed',
						'Your session renewed. Upload the file again.'
					);
				}
				return proxy(event, 2, body);
			}
			if (refreshed.reason === 'unavailable') {
				// Go is down or slow, not the session: keep the cookies and let the
				// client retry instead of signing the user out.
				await upstream.body?.cancel();
				return jsonError(503, 'refresh_unavailable', SESSION_RENEWAL_FAILED_MESSAGE);
			}
		}
		// Refresh rejected, no refresh cookie, or the renewed token was refused too:
		// the session is over. Tagged so the client signs out only for this 401.
		await upstream.body?.cancel();
		return jsonError(401, SESSION_EXPIRED_CODE, 'Your session has expired');
	}

	const headers = pickResponseHeaders(upstream.headers, config.GO_API_URL);
	if (REDIRECT_STATUSES.has(upstream.status)) {
		await upstream.body?.cancel();
		if (!REDIRECTABLE_METHODS.has(request.method)) {
			return jsonError(502, 'upstream_redirect', 'Go API answered a write with a redirect');
		}
		if (!headers.has('location')) {
			return jsonError(502, 'upstream_redirect', 'Go API returned an unusable redirect');
		}
		return new Response(null, { status: upstream.status, headers });
	}
	if (upstream.ok && endsHeldSession(request.method, path, held)) {
		// The held session ended: the token goes, and the answer is the fingerprint of the context the cookies name
		// now (the tab follows its own change in place, like an operator scope exit).
		await upstream.body?.cancel();
		clearImpersonation(cookies);
		return Response.json(
			{ scope_context: scopeFingerprint(readOperatorScope(cookies), cookies) },
			{ status: 200, headers }
		);
	}
	if (NULL_BODY_STATUSES.has(upstream.status)) {
		return new Response(null, { status: upstream.status, headers });
	}
	if (upstream.ok && opensSession) {
		const data: unknown = await upstream.json().catch(() => null);
		// A session opened: hold its scoped token. An answer that cannot be held (no token of this session for this
		// operator, no usable expiry) is a bad gateway: nothing is held and nothing of it reaches the browser, and the
		// session Go opened ends (best effort) rather than live unheld until its expiry.
		if (holdImpersonation(cookies, data) === null) {
			const opened = sessionIdOf(data);
			if (opened !== null) await endImpersonationSession(cookies, opened);
			log('warn', 'impersonation answer not held', {
				correlation_id: correlationId,
				route: 'api/[...path]',
				method: request.method,
				status: 502
			});
			return jsonError(
				502,
				'upstream_invalid',
				'Go API answered the session in a way the BFF cannot hold'
			);
		}
		// Exclusive with the operator scope; the answer names the new context (the session, no scope).
		clearOperatorScope(cookies);
		const answer = {
			...(stripTokenFields(data) as Record<string, unknown>),
			scope_context: scopeFingerprint(readOperatorScope(cookies), cookies)
		};
		return Response.json(answer, { status: upstream.status, headers });
	}
	// Streamed straight through: no buffering of large exports. Bounded by an idle clock, never a total one: no byte
	// from Go for 30 s ends the stream (the browser sees it fail); one log line, never the path, query or body.
	const streamed = upstream.body
		? idleBoundedBody(upstream.body, UPLOAD_IDLE_MS, () =>
				log('warn', 'upstream response stalled', {
					correlation_id: correlationId,
					route: 'api/[...path]',
					method: request.method,
					status: upstream.status,
					duration_ms: Date.now() - sentAt
				})
			)
		: null;
	return new Response(streamed, { status: upstream.status, headers });
}

export const GET = (e: RequestEvent) => proxyWithRenewalSignal(e);
export const POST = (e: RequestEvent) => proxyWithRenewalSignal(e);
export const PUT = (e: RequestEvent) => proxyWithRenewalSignal(e);
export const PATCH = (e: RequestEvent) => proxyWithRenewalSignal(e);
export const DELETE = (e: RequestEvent) => proxyWithRenewalSignal(e);
