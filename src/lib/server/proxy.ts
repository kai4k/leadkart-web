/**
 * Pure helpers for the BFF proxy (`routes/api/[...path]/+server.ts`).
 * Everything security-relevant about the proxy is decided here so it can
 * be unit-tested without a server.
 */

import { anySignal, deadlineSignal } from '../api/abort.ts';
import { currentClientAddress, FORWARDED_FOR_HEADER } from './client-address.ts';
import { config } from './config.ts';
import { CORRELATION_HEADER, currentCorrelationId } from './correlation.ts';

const UPSTREAM_PREFIX = '/api/v1/';
const SEGMENT_DELIMITERS = new Set(['/', '\\', '?', '#']);

function hasForbiddenChar(segment: string): boolean {
	for (const ch of segment) {
		const code = ch.charCodeAt(0);
		if (code <= 0x1f || code === 0x7f || SEGMENT_DELIMITERS.has(ch)) return true;
	}
	return false;
}

/**
 * Build the Go URL for a proxied request, or null when the path is not a
 * plain `v1/...` path.
 *
 * `path` is SvelteKit's rest param, already percent-decoded once. Every
 * segment is validated and then re-encoded, so a segment such as
 * `%2e%2e` (left over from a double-encoded `..`) is sent to Go as the
 * literal text `%252e%252e` rather than being read as `..` by the URL
 * parser. The final pathname and origin are asserted as a last line of
 * defence.
 */
export function buildUpstreamUrl(base: string, path: string, search: string): URL | null {
	const segments = path.split('/');
	if (segments.length < 2 || segments[0] !== 'v1') return null;

	for (const segment of segments) {
		if (segment === '' || segment === '.' || segment === '..') return null;
		if (hasForbiddenChar(segment)) return null;
		let decoded: string;
		try {
			decoded = decodeURIComponent(segment);
		} catch {
			return null;
		}
		if (decoded === '.' || decoded === '..') return null;
	}

	let origin: string;
	let url: URL;
	try {
		origin = new URL(base).origin;
		url = new URL(`/api/${segments.map(encodeURIComponent).join('/')}${search}`, origin);
	} catch {
		return null;
	}
	if (url.origin !== origin || !url.pathname.startsWith(UPSTREAM_PREFIX)) return null;
	return url;
}

/**
 * Endpoints whose whole purpose is to return tokens. The browser can never reach them through the /api proxy (it
 * refuses these paths); only the BFF's own routes and actions call them (via goAuthFetch, and the company switch via
 * goFetch). ADR 0079: the company choice after the password (its list reads the choice token) and the switch.
 */
const TOKEN_ENDPOINTS = new Set([
	'v1/auth/login',
	'v1/auth/refresh',
	'v1/auth/login/companies',
	'v1/auth/login/company',
	'v1/auth/company-switches',
	// the step-up answers a new access token: /api/auth/step-up keeps it in the cookie
	'v1/auth/step-up',
	// the second step of a sign-in (F7 review M-1): the BFF's own server routes own these, never the browser
	'v1/auth/login/mfa',
	'v1/auth/login/mfa/enrolment',
	'v1/auth/login/mfa/enrolment/confirmation'
]);
export function isTokenEndpoint(path: string): boolean {
	return TOKEN_ENDPOINTS.has(path);
}

/** Responses that carry tokens next to data the browser does need. */
export function scrubsTokens(method: string, path: string): boolean {
	return method === 'POST' && path === 'v1/platform/impersonation/sessions';
}

const TOKEN_FIELDS = new Set([
	'access_token',
	'refresh_token',
	'token',
	'id_token',
	'token_type',
	'device_token'
]);
export function stripTokenFields(body: unknown): unknown {
	if (body === null || typeof body !== 'object' || Array.isArray(body)) return body;
	return Object.fromEntries(Object.entries(body).filter(([key]) => !TOKEN_FIELDS.has(key)));
}

/** No conditional requests are forwarded and responses are no-store, so no etag / last-modified. */
const FORWARDED_RESPONSE_HEADERS = [
	'content-type',
	'content-disposition',
	'retry-after',
	'x-correlation-id'
];

/**
 * A Go `Location` is forwarded only as a same-origin relative `/api/v1/...`
 * path: an absolute URL must be on the Go origin (and is stripped to
 * path + query, so the internal host never leaks); anything else is dropped.
 */
function sanitiseLocation(value: string, goOrigin: string): string | null {
	let url: URL;
	try {
		url = new URL(value, goOrigin);
	} catch {
		return null;
	}
	if (url.origin !== goOrigin || !url.pathname.startsWith(UPSTREAM_PREFIX)) return null;
	return url.pathname + url.search;
}

/** Allowlist of upstream response headers. Authenticated responses are never cached. */
export function pickResponseHeaders(upstream: Headers, goBaseUrl: string): Headers {
	const out = new Headers();
	for (const name of FORWARDED_RESPONSE_HEADERS) {
		const value = upstream.get(name);
		if (value) out.set(name, value);
	}
	const location = upstream.get('location');
	if (location) {
		const safe = sanitiseLocation(location, new URL(goBaseUrl).origin);
		if (safe) out.set('location', safe);
	}
	out.set('cache-control', 'no-store');
	return out;
}

export interface UpstreamTimeout {
	signal: AbortSignal;
	/** Call as soon as the response headers arrive: the timeout bounds time-to-first-byte only. */
	headersReceived: () => void;
}

/**
 * Abort signal for an upstream call. Fires with a `TimeoutError` when no
 * response headers arrive within `ms`, and follows `parent` (the browser
 * request) so a disconnect cancels the upstream call. Unlike
 * `AbortSignal.timeout`, the clock stops once headers are in, so a long
 * streamed export is never cut off. The signal keeps following `parent` after
 * that (the listeners live and die with the request).
 */
export function upstreamTimeout(parent: AbortSignal | undefined, ms: number): UpstreamTimeout {
	const { signal, stopTimer } = deadlineSignal(parent, ms);
	return { signal, headersReceived: stopTimer };
}

/**
 * One restartable clock: `restart(ms)` (re)starts it, `stop()` clears it. The one clock under an upload's idle and
 * time-to-first-byte limits and under the response body's idle limit.
 */
function createClock(onFire: (ms: number) => void) {
	let timer: ReturnType<typeof setTimeout> | undefined;
	return {
		restart(ms: number) {
			clearTimeout(timer);
			timer = setTimeout(() => onFire(ms), ms);
		},
		stop: () => clearTimeout(timer)
	};
}

/** Why an upload's transfer ended before Go answered, when it was the transfer's fault (not Go's). */
type UploadTransferFailure = 'length_mismatch' | 'stalled';

export interface UploadTransfer {
	/** The browser's body as Go receives it: counted, and cut where it runs past its declared length. */
	body: ReadableStream<Uint8Array>;
	signal: AbortSignal;
	/** Call as soon as Go's response headers arrive: every clock stops (the signal keeps following `parent`). */
	headersReceived: () => void;
	/** Why the transfer failed, when it did: the body was not its declared length, or no byte came for `idleMs`. */
	failure: () => UploadTransferFailure | null;
}

/**
 * An upload's clocks and count (program task X1, review I1/M2). While the body is sending there is no total budget,
 * only an idle limit: no byte for `idleMs` ends the call (a phone on a slow link takes as long as it takes, a stalled
 * one does not hold the socket). Once the last byte is out, Go has `ttfbMs` to answer (its time to first byte, per
 * path). The proxy counts the bytes itself: past the declared `length` (which `bodySizeRefusal` held within the cap)
 * the body is cut and the call fails, as is a body that ends short of it, so what Go receives is exactly the
 * `Content-Length` it was told. The signal follows `parent` (the browser request) throughout.
 */
export function uploadTransfer(
	source: ReadableStream<Uint8Array>,
	parent: AbortSignal | undefined,
	{ length, idleMs, ttfbMs }: { length: number; idleMs: number; ttfbMs: number }
): UploadTransfer {
	const own = new AbortController();
	let failure: UploadTransferFailure | null = null;
	let firing: UploadTransferFailure | null = null;
	const timer = createClock(() => {
		failure = firing;
		own.abort(new DOMException(firing ? 'Upload stalled' : 'Request timed out', 'TimeoutError'));
	});
	const clock = (ms: number, why: UploadTransferFailure | null) => {
		firing = why;
		timer.restart(ms);
	};
	const cut = (message: string) => {
		timer.stop();
		failure = 'length_mismatch';
		const reason = new RangeError(message);
		own.abort(reason);
		return reason;
	};
	let sent = 0;
	const counted = new TransformStream<Uint8Array, Uint8Array>({
		transform(chunk, controller) {
			sent += chunk.byteLength;
			if (sent > length) return controller.error(cut('The body runs past its Content-Length'));
			clock(idleMs, 'stalled');
			controller.enqueue(chunk);
		},
		flush(controller) {
			if (sent !== length)
				return controller.error(cut('The body ends short of its Content-Length'));
			// Sent in full: from here Go's time to first byte.
			clock(ttfbMs, null);
		}
	});
	clock(idleMs, 'stalled');
	const combined = parent ? anySignal([parent, own.signal]) : undefined;
	const signal = combined?.signal ?? own.signal;
	return {
		body: source.pipeThrough(counted, { signal }),
		signal,
		headersReceived: timer.stop,
		failure: () => failure
	};
}

/**
 * Go's response body once its headers are in: bounded by an IDLE limit, never a total one. The clock runs only while
 * a read of Go's body is waiting: no byte for `idleMs` cancels Go's side, errors the stream (the reader sees a
 * `TimeoutError`) and calls `onStall` once. A body that keeps sending, however long (an export), is never cut, and a
 * slow browser (backpressure: no read waiting) is not Go's stall.
 */
export function idleBoundedBody(
	source: ReadableStream<Uint8Array>,
	idleMs: number,
	onStall: () => void
): ReadableStream<Uint8Array> {
	const reader = source.getReader();
	let stalled = false;
	let out: ReadableStreamDefaultController<Uint8Array>;
	const clock = createClock(() => {
		stalled = true;
		onStall();
		const reason = new DOMException('Upstream response stalled', 'TimeoutError');
		void reader.cancel(reason).catch(() => {});
		out.error(reason);
	});
	return new ReadableStream<Uint8Array>({
		start: (controller) => void (out = controller),
		async pull(controller) {
			clock.restart(idleMs);
			try {
				const { done, value } = await reader.read();
				if (stalled) return;
				clock.stop();
				if (done) controller.close();
				else controller.enqueue(value);
			} catch (err) {
				clock.stop();
				if (!stalled) controller.error(err);
			}
		},
		cancel(reason) {
			clock.stop();
			return reader.cancel(reason);
		}
	});
}

/**
 * Pre-login Go call (login, password reset, refresh, ...): POST JSON (or a GET without a body), no auth, no
 * scope. Never follows redirects. The deadline covers the WHOLE exchange: these bodies are
 * small token / error envelopes, so the body is read before the clock stops and returned as a
 * fresh `Response` (same status and headers). A stalled body therefore rejects with the same
 * timeout as a stalled header, instead of waiting for undici's 300 s body timeout while a
 * single-flight refresh holds every request of the session.
 * Throws on transport failure or timeout: callers catch, use
 * `isUpstreamTimeout` and answer 504 / 502. Never logs the body (it can hold
 * a password or token). `fetchFn` is for tests (refresh).
 * Re-exported from go-fetch.ts; defined here because go-fetch.ts imports auth-refresh.ts, which needs it.
 */
export async function goAuthFetch(
	path: `/v1/${string}`,
	init: { method?: 'GET' | 'POST'; body?: unknown; headers?: Record<string, string> } = {},
	fetchFn: typeof fetch = fetch
): Promise<Response> {
	const timeout = upstreamTimeout(undefined, config.UPSTREAM_TIMEOUT_MS);
	try {
		const requestHeaders: Record<string, string> = {
			...init.headers,
			'content-type': 'application/json',
			accept: 'application/json'
		};
		// Go rate-limits login / refresh / reset per client address: tell it whose call this is.
		const address = currentClientAddress();
		if (address !== undefined) requestHeaders[FORWARDED_FOR_HEADER] = address;
		// The request's correlation id (correlation.ts): Go logs the same id.
		const correlationId = currentCorrelationId();
		if (correlationId !== undefined) requestHeaders[CORRELATION_HEADER] = correlationId;
		const resp = await fetchFn(`${config.GO_API_URL}/api${path}`, {
			method: init.method ?? 'POST',
			redirect: 'manual',
			signal: timeout.signal,
			headers: requestHeaders,
			body: init.body === undefined ? undefined : JSON.stringify(init.body)
		});
		// A status that cannot carry a body (redirects arrive as-is under redirect: 'manual').
		const text = NULL_BODY_STATUS.has(resp.status) ? null : await readCapped(resp);
		// The re-wrapped body is decoded text of a different length: these two no longer describe it.
		const headers = new Headers(resp.headers);
		headers.delete('content-encoding');
		headers.delete('content-length');
		return new Response(text, { status: resp.status, statusText: resp.statusText, headers });
	} finally {
		timeout.headersReceived();
	}
}

/** What a pre-login answer may weigh: these are small token / error envelopes. */
export const AUTH_BODY_LIMIT_BYTES = 64 * 1024;

/** An upstream answer larger than the pre-login cap: a bad gateway, not a client problem. */
class UpstreamBodyTooLarge extends Error {
	constructor() {
		super('Upstream response body exceeds the pre-login limit');
		this.name = 'UpstreamBodyTooLarge';
	}
}

/** Read through the body reader; past the cap the stream is cancelled and the call fails. */
async function readCapped(resp: Response): Promise<string> {
	if (!resp.body) return '';
	const reader = resp.body.getReader();
	const decoder = new TextDecoder();
	let received = 0;
	let text = '';
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		received += value.byteLength;
		if (received > AUTH_BODY_LIMIT_BYTES) {
			await reader.cancel().catch(() => {});
			throw new UpstreamBodyTooLarge();
		}
		text += decoder.decode(value, { stream: true });
	}
	return text + decoder.decode();
}

const NULL_BODY_STATUS = new Set([101, 204, 205, 304]);

/**
 * True when an upstream call failed because Go was too slow: our own
 * time-to-first-byte abort (`TimeoutError`) or undici's body timeout while a
 * response was streaming (`TypeError` whose cause is `UND_ERR_BODY_TIMEOUT`).
 * One definition for the proxy and server loads, so both answer 504.
 */
export function isUpstreamTimeout(err: unknown): boolean {
	if (err instanceof DOMException && err.name === 'TimeoutError') return true;
	if (!(err instanceof TypeError)) return false;
	return (err.cause as { code?: unknown } | undefined)?.code === 'UND_ERR_BODY_TIMEOUT';
}

/**
 * True for a failure that IS the upstream's (or the network's): a timeout, a fetch that could not
 * connect (undici's `TypeError('fetch failed')`, or any TypeError carrying a connection error code),
 * or an oversized pre-login body. A programming error (a TypeError from our own code) is not one.
 */
export function isUpstreamFailure(err: unknown): boolean {
	if (isUpstreamTimeout(err) || err instanceof UpstreamBodyTooLarge) return true;
	if (!(err instanceof TypeError)) return false;
	if (err.message === 'fetch failed') return true;
	return typeof (err.cause as { code?: unknown } | undefined)?.code === 'string';
}

/** The status a failed upstream call is reported as: 504 when Go was too slow, else 502. The one mapping. */
export function upstreamStatus(err: unknown): 502 | 504 {
	return isUpstreamTimeout(err) ? 504 : 502;
}
