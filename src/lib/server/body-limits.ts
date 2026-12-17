/**
 * How large a request body may be, per path: the one table (program task X1). adapter-node refuses a body above
 * `BODY_SIZE_LIMIT` with a bare 413 before the app sees it, so that global limit is raised to the largest cap here
 * (`LARGEST_BODY_LIMIT`; config.ts refuses to start below it) only to let an upload through; the real limit is this
 * table.
 *
 *   - An upload path (below) takes a body up to its cap, and only with a `Content-Length`: without one it is 411, above
 *     the cap 413 `file_too_large` with `max_bytes` (RFC 9457 members beside the BFF's `{ error, message }` envelope,
 *     so the client's `FileTooLargeError` carries the cap). The proxy streams its body to Go without buffering.
 *   - Every other path keeps the 1 MiB it always had (a bulk import chunk is up to 960,000 bytes): above it 413
 *     `body_too_large`. The proxy reads such a body into memory once, capped (a chunked body without a length
 *     included), so it can replay it after a refresh; the other routes (form actions, the BFF's own endpoints) are
 *     held by `bodyLimitHandle`, which also refuses a body without a length there (no browser sends one).
 *
 * Later slices add their upload paths to `UPLOAD_LIMITS`, nowhere else. Pure and without I/O: config.ts reads the
 * largest cap at start-up, so this module imports nothing of the server's.
 */
import type { Handle } from '@sveltejs/kit/hooks';

const KiB = 1024;
const MiB = 1024 * KiB;

/** Every path that is not an upload: the 1 MiB the BFF always took (a bulk import chunk is up to 960,000 bytes). */
export const DEFAULT_BODY_LIMIT = MiB;

/** Time to first byte of Go's answer to an upload, counted from its last byte sent (`UploadLimit.ttfbMs`). */
export const UPLOAD_TTFB_MS = 10_000;

/**
 * While an upload is sending, the longest wait for its next byte. No total budget replaces it: a large file on a slow
 * link takes as long as it takes, a stalled one ends here (the proxy's `uploadTransfer`).
 */
export const UPLOAD_IDLE_MS = 30_000;

export interface UploadLimit {
	method: 'POST';
	/** The proxied path under `/api/` (`v1/files`); a `{name}` segment matches any one segment. */
	path: string;
	maxBytes: number;
	/** How long Go may take to answer once the whole body is sent (`UPLOAD_TTFB_MS` unless it converts first). */
	ttfbMs: number;
	why: string;
}

/** The upload paths and their caps: the file's own limit plus 64 KiB for the multipart envelope where Go caps a file. */
export const UPLOAD_LIMITS: readonly UploadLimit[] = [
	{
		method: 'POST',
		path: 'v1/files',
		maxBytes: MiB + 64 * KiB,
		ttfbMs: UPLOAD_TTFB_MS,
		why: 'A document upload: a file of up to 1 MiB in a multipart body.'
	},
	{
		method: 'POST',
		path: 'v1/files/employee-documents',
		maxBytes: 5 * MiB + 64 * KiB,
		ttfbMs: UPLOAD_TTFB_MS,
		why: "A person's document (People): a file of up to 5 MiB in a multipart body."
	},
	{
		method: 'POST',
		path: 'v1/imports/marg-conversions',
		maxBytes: 24 * MiB,
		// Go converts the whole file before it answers (Go plan 8).
		ttfbMs: 60_000,
		why: "A MARG export for the converter: the company's whole masters file, up to 24 MiB, converted before Go answers."
	}
];

/** The largest body any path takes: adapter-node's `BODY_SIZE_LIMIT` must be at least this. */
export const LARGEST_BODY_LIMIT = Math.max(
	DEFAULT_BODY_LIMIT,
	...UPLOAD_LIMITS.map((l) => l.maxBytes)
);

const SEGMENT = /^\{[a-z_]+\}$/;
function matches(pattern: string, path: string): boolean {
	const want = pattern.split('/');
	const have = path.split('/');
	return want.length === have.length && want.every((s, i) => s === have[i] || SEGMENT.test(s));
}

/** The entry of an upload path (`method` + the proxied path under `/api/`), or undefined when it is not one. */
export function uploadLimit(method: string, path: string): UploadLimit | undefined {
	return UPLOAD_LIMITS.find((l) => l.method === method && matches(l.path, path));
}

/** The cap of an upload path, or undefined when it is not one. */
export function uploadBodyLimit(method: string, path: string): number | undefined {
	return uploadLimit(method, path)?.maxBytes;
}

/** The declared `Content-Length` of a request, when it is a whole number of bytes (`bodySizeRefusal` checked it). */
export function declaredLength(headers: Headers): number | undefined {
	const length = contentLength(headers);
	return length === undefined || Number.isNaN(length) ? undefined : length;
}

const MUTATING: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function refusal(status: 411 | 413, code: string, message: string, maxBytes?: number): Response {
	return Response.json(
		{
			type: 'about:blank',
			title: status === 411 ? 'Length Required' : 'Content Too Large',
			status,
			detail: message,
			code,
			error: code,
			message,
			...(maxBytes === undefined ? {} : { max_bytes: maxBytes })
		},
		{ status, headers: { 'cache-control': 'no-store' } }
	);
}

/** `Content-Length` as a whole number of bytes; undefined when absent, NaN when it is not one. */
function contentLength(headers: Headers): number | undefined {
	const raw = headers.get('content-length');
	if (raw === null) return undefined;
	return /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : Number.NaN;
}

/**
 * The proxy's check, before it reads a body (`path` is the proxied path under `/api/`): an upload path needs a
 * `Content-Length` (411) within its cap (413 `file_too_large`); any other path a declared length within 1 MiB (413
 * `body_too_large`; a body without a length is read capped by `readBodyCapped`). Null when the body may be read.
 */
export function bodySizeRefusal(method: string, path: string, headers: Headers): Response | null {
	if (!MUTATING.has(method)) return null;
	const length = contentLength(headers);
	const cap = uploadBodyLimit(method, path);
	if (cap !== undefined) {
		if (length === undefined || Number.isNaN(length)) {
			return refusal(411, 'length_required', 'An upload must say its length (Content-Length)');
		}
		if (length > cap) return refusal(413, 'file_too_large', 'The file is too large', cap);
		return null;
	}
	if (length !== undefined && (Number.isNaN(length) || length > DEFAULT_BODY_LIMIT)) {
		return bodyTooLarge();
	}
	return null;
}

/** 413 `body_too_large` with the 1 MiB every path but an upload takes. */
export function bodyTooLarge(): Response {
	return refusal(413, 'body_too_large', 'The request body is too large', DEFAULT_BODY_LIMIT);
}

/** A request body read into memory up to `limit` bytes; null (the stream cancelled) when it is longer. */
export async function readBodyCapped(request: Request, limit: number): Promise<ArrayBuffer | null> {
	if (request.body === null) return new ArrayBuffer(0);
	const reader = request.body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > limit) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	const out = new Uint8Array(total);
	let at = 0;
	for (const chunk of chunks) {
		out.set(chunk, at);
		at += chunk.byteLength;
	}
	return out.buffer;
}

/**
 * The proxy's Kit route id, segment by segment (a route id, not a URL: nothing here calls the network, and the
 * no-raw-api-fetch tripwire reads a whole `/api` string as a call).
 */
const PROXY_ROUTE_SEGMENTS: readonly string[] = ['', 'api', '[...path]'];

/**
 * The proxy's route (`api/[...path]`): it holds its paths itself (`bodySizeRefusal`, `readBodyCapped`), streaming
 * the uploads. Its exact route id only, so another rest route (`(dev)/files/[...path]`) never passes for it.
 */
function isProxyRoute(routeId: string | null): boolean {
	const segments = routeId?.split('/') ?? [];
	return (
		segments.length === PROXY_ROUTE_SEGMENTS.length &&
		segments.every((s, i) => s === PROXY_ROUTE_SEGMENTS[i])
	);
}

/**
 * Every other route (form actions, the BFF's own endpoints): a declared body above 1 MiB is 413, and a body without
 * a `Content-Length` (chunked) is 411. adapter-node no longer stops it at 1 MiB (its limit is the largest upload's),
 * and no browser form or fetch with a known body sends one without a length.
 */
export const bodyLimitHandle: Handle = ({ event, resolve }) => {
	const { request } = event;
	if (isProxyRoute(event.route.id) || !MUTATING.has(request.method)) {
		return resolve(event);
	}
	const length = contentLength(request.headers);
	if (length === undefined && request.headers.has('transfer-encoding')) {
		return refusal(411, 'length_required', 'A request body must say its length (Content-Length)');
	}
	if (length !== undefined && (Number.isNaN(length) || length > DEFAULT_BODY_LIMIT)) {
		return bodyTooLarge();
	}
	return resolve(event);
};
