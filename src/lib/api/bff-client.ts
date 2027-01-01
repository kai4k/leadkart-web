/**
 * Browser → BFF (/api/*) client. The BFF proxy adds the Bearer token and X-Tenant-Id.
 * Two call styles, because Go mutations answer 204 or an id-only 201/200 (backend-checklist #9):
 *   api.post(path, body)                 → void (any 2xx)
 *   api.postJson(path, body, schema)     → parsed body (only when the caller needs the id)
 * A write whose route requires `X-Command-Id` does not compile without it (`command-paths.ts`).
 * Paths are literals; query params go in opts.query (arrays serialise as
 * repeated keys: `{ s: ['a','b'] }` -> `?s=a&s=b`; NaN/Infinity throw).
 * Timeouts: reads default to DEFAULT_TIMEOUT_MS, which MUST stay above 3 x the BFF's
 * UPSTREAM_TIMEOUT_MS (attempt -> refresh -> retry; see timeouts.ts). Mutations have NO
 * default client timeout (the BFF bounds them); `timeoutMs` overrides, 0/Infinity = none.
 */
import { z } from 'zod';
import {
	ApiError,
	DownloadCutOffError,
	DownloadTooLargeError,
	DownloadTooLongError,
	isApiError,
	ScopeChangedError,
	SchemaError,
	TimeoutError,
	type ApiErrorBody,
	type ResponseHead
} from './api-errors.ts';
import { resetPending, contextAccepted } from './hard-reset.ts';
import { anySignal, requestSignal } from './abort.ts';
import { DEFAULT_READ_TIMEOUT_MS } from './timeouts.ts';
import { getCsrfToken } from './csrf.ts';
import { page } from '$app/state';
import { dispositionName } from './content-disposition.ts';
import { refreshCapabilities } from './capabilities-refresh.ts';
import { SCOPE_CONTEXT_HEADER, SESSION_RENEWED_HEADER } from './scope-header.ts';
import type { NeedsCommandId, WriteMethod } from './command-paths.ts';

/**
 * A download's body may take as long as it needs, but not stand still: no chunk for this long and it
 * is cancelled (a stalled export would otherwise hold the connection and the button for ever).
 */
export const DOWNLOAD_IDLE_TIMEOUT_MS = 30_000;
/** The whole body, however steadily it drips: 10 minutes (`maxDownloadMs` overrides). */
export const DOWNLOAD_MAX_DURATION_MS = 10 * 60_000;
/** The whole body, in bytes: 100 MB (`maxDownloadBytes` overrides). */
export const DOWNLOAD_MAX_BYTES = 100 * 1024 * 1024;

/** Default client timeout for reads. Must exceed 3 x the BFF upstream timeout; see timeouts.ts. */
export const DEFAULT_TIMEOUT_MS = DEFAULT_READ_TIMEOUT_MS;
/**
 * The 5xx codes that state the write never ran: the BFF did not forward it (or Go refused the session first), or Go
 * refused before any work. Every other 5xx, coded or not, may follow a commit.
 */
const NOT_WRITTEN_CODES: ReadonlySet<string> = new Set([
	'refresh_unavailable',
	'upload_not_replayed',
	'service_busy'
]);
export const MAYBE_SAVED_COPY = 'This may already be saved. Check before you enter it again.';

/** `failure`, saying the write may be saved: only a write with a command id can be doubled by entering it again. */
function maybeSaved<E extends Error>(failure: E, opts: RequestOptions | undefined): E {
	if (new Headers(opts?.headers).has('X-Command-Id') && !opts?.resendSafe)
		failure.message = MAYBE_SAVED_COPY;
	return failure;
}
export type QueryValue =
	string | number | boolean | null | undefined | readonly (string | number)[];
export type QueryParams = Readonly<Record<string, QueryValue>>;
export interface RequestOptions {
	query?: QueryParams;
	signal?: AbortSignal;
	timeoutMs?: number;
	headers?: Record<string, string>;
	/** `getFile` only: cap on the body's total duration (default `DOWNLOAD_MAX_DURATION_MS`; Infinity = none). */
	maxDownloadMs?: number;
	/** `getFile` only: cap on the body's size in bytes (default `DOWNLOAD_MAX_BYTES`; Infinity = none). */
	maxDownloadBytes?: number;
	/** A read for a person who is not signed in: no cookie goes, so the BFF reads and renews no session for it. */
	anonymous?: boolean;
	/** A read made by a page's load (`first-screen.ts`), not by the committed page: reads only. */
	via?: LoadTransport;
	/** A write Go works through item by item: sending it again is safe, so no reply needs no warning. */
	resendSafe?: boolean;
}

/**
 * How a load's read reaches the BFF. A load runs before its page is committed (on the server, before anything is
 * rendered), so it cannot use the global `fetch` or the committed page's fingerprint: it brings Kit's `fetch` (on the
 * server it calls the BFF route in-process with the request's cookies; in the browser it replays what the server
 * inlined) and the fingerprint of the context it loads for (the (app) layout's `scopeContext`).
 */
export interface LoadTransport {
	readonly fetch: typeof fetch;
	readonly scopeContext: string | undefined;
	/** Ends the read: the server's time budget, or an already-aborted signal when only a replay may answer. */
	readonly signal: AbortSignal;
}
/** A download: the bytes, typed as the caller asked, and the name Go gave it. */
export interface DownloadedFile {
	blob: Blob;
	name: string | undefined;
}

interface BlobLimits {
	idleMs: number;
	maxMs: number;
	maxBytes: number;
}
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const verb = (method: WriteMethod) => method.toUpperCase() as Method;

function queryScalar(key: string, value: unknown): string {
	if (typeof value === 'number' && !Number.isFinite(value))
		throw new TypeError(`buildQueryString: non-finite number for "${key}" (${String(value)})`);
	return String(value);
}

/**
 * Query serialiser. An array value becomes REPEATED keys (`{ s: ['a','b'] }` -> `?s=a&s=b`), the
 * form Go's multi-value parameters read. An endpoint where Go expects ONE comma-separated value
 * (e.g. search `include=a,b`) must be joined by its gateway before it reaches here (the search
 * gateway passes `include` as a pre-joined string); never rely on this function to comma-join.
 */
export function buildQueryString(query?: QueryParams): string {
	if (!query) return '';
	const qs = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value === undefined || value === null || value === '') continue;
		if (Array.isArray(value)) {
			for (const v of value) if (v !== '') qs.append(key, queryScalar(key, v));
		} else {
			qs.set(key, queryScalar(key, value));
		}
	}
	const s = qs.toString();
	return s ? `?${s}` : '';
}

/**
 * The body of a download as a Blob, chunk by chunk: an idle clock restarts with every chunk and
 * aborts the read (and cancels the stream) when nothing arrives for `idleMs` (never when it is not
 * finite); `signal` (the caller's, plus the deadline while it still runs) cancels it at once. Rejects with `TimeoutError` / the signal's reason.
 */
async function readBlobBody(
	response: Response,
	{ idleMs, maxMs, maxBytes }: BlobLimits,
	signal: AbortSignal | undefined
): Promise<Blob> {
	if (!response.body) return response.blob();
	const reader = response.body.getReader();
	const chunks: Uint8Array<ArrayBuffer>[] = [];
	let received = 0;
	let idle: ReturnType<typeof setTimeout> | undefined;
	let total: ReturnType<typeof setTimeout> | undefined;
	let stop: (() => void) | undefined;
	const gone = new Promise<never>((_, reject) => {
		const onAbort = () => reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
		if (signal?.aborted) onAbort();
		else signal?.addEventListener('abort', onAbort, { once: true });
		stop = () => signal?.removeEventListener('abort', onAbort);
		// The overall cap: a body that drips for ever never trips the idle clock.
		if (Number.isFinite(maxMs)) total = setTimeout(() => reject(new DownloadTooLongError()), maxMs);
	});
	gone.catch(() => {});
	try {
		for (;;) {
			const next = await Promise.race([
				reader.read(),
				...(Number.isFinite(idleMs)
					? [
							new Promise<never>((_, reject) => {
								idle = setTimeout(() => reject(new TimeoutError()), idleMs);
							})
						]
					: []),
				gone
			]);
			clearTimeout(idle);
			if (next.done) break;
			received += next.value.byteLength;
			if (received > maxBytes) throw new DownloadTooLargeError();
			chunks.push(next.value as Uint8Array<ArrayBuffer>);
		}
		return new Blob(chunks);
	} catch (cause) {
		await reader.cancel(cause).catch(() => {});
		throw cause;
	} finally {
		clearTimeout(idle);
		clearTimeout(total);
		stop?.();
	}
}

function safeJsonParse(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}

async function send(
	method: Method,
	path: string,
	body: unknown,
	opts: RequestOptions = {},
	expectJson: boolean | 'optional' = false,
	asBlob = false
): Promise<unknown> {
	// A hard reset is under way, or was declined and the page is stale behind its banner: nothing
	// leaves this page. Code outside the children the layout removed (a toast's Undo) would
	// otherwise send under the fingerprint of the NEW context with data meant for the old one.
	if (resetPending()) throw new ScopeChangedError();
	const via = opts.via;
	// a load only reads: a write always goes out from the committed page, with its CSRF token and fingerprint
	if (via && method !== 'GET')
		throw new TypeError(`${method} ${path}: a load's transport is for reads only`);
	const headers = new Headers(opts.headers);
	headers.set('Accept', asBlob ? '*/*' : 'application/json');
	// A form goes out untouched: the browser writes the multipart content type with its boundary.
	const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
	if (body !== undefined && !isForm) headers.set('Content-Type', 'application/json');
	// The context this page shows. The BFF compares it with the scope cookie (shared by every tab)
	// and answers 409 scope_changed instead of running the call in another tenant.
	headers.delete(SCOPE_CONTEXT_HEADER);
	// Read from the data the page has COMMITTED, at send time: a load (a preload runs it without any
	// navigation following) never moves it, only a committed navigation or invalidation does.
	const context = via
		? via.scopeContext
		: (page.data as { scopeContext?: unknown } | undefined)?.scopeContext;
	if (typeof context === 'string') headers.set(SCOPE_CONTEXT_HEADER, context);
	// CSRF double-submit: echo the lk_csrf cookie on mutations.
	if (method !== 'GET') {
		const csrf = getCsrfToken();
		if (csrf) headers.set('X-CSRF-Token', csrf);
	}
	const caller = via
		? anySignal(opts.signal ? [opts.signal, via.signal] : [via.signal])
		: { signal: opts.signal, cleanup: () => {} };
	const { signal, timedOut, stopTimer, dispose } = requestSignal(
		caller.signal,
		opts.timeoutMs ?? (method === 'GET' ? DEFAULT_TIMEOUT_MS : undefined)
	);
	let response: Response;
	let text = '';
	let blob: Blob | undefined;
	let receivingFile = false;
	try {
		response = await (via?.fetch ?? fetch)(
			`/api${path.startsWith('/') ? path : `/${path}`}${buildQueryString(opts.query)}`,
			{
				method,
				headers,
				credentials: opts.anonymous ? 'omit' : 'same-origin',
				body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
				signal
			}
		);
		// A download's deadline covers the HEADERS only: a large export streams for as long as it needs
		// (the caller's own signal still cancels it, and a body that stands still for
		// DOWNLOAD_IDLE_TIMEOUT_MS is cancelled), where the read budget would cut a slow body. An ERROR
		// answer is a small JSON body: it is read under the normal deadline.
		if (asBlob && response.ok) {
			stopTimer();
			receivingFile = true;
			blob = await readBlobBody(
				response,
				{
					idleMs: DOWNLOAD_IDLE_TIMEOUT_MS,
					maxMs: opts.maxDownloadMs ?? DOWNLOAD_MAX_DURATION_MS,
					maxBytes: opts.maxDownloadBytes ?? DOWNLOAD_MAX_BYTES
				},
				signal
			);
		} else if (asBlob) {
			text = await (
				await readBlobBody(
					response,
					{
						idleMs: Number.POSITIVE_INFINITY,
						maxMs: Number.POSITIVE_INFINITY,
						maxBytes: Number.POSITIVE_INFINITY
					},
					signal
				)
			).text();
		} else text = await response.text();
	} catch (cause) {
		if (caller.signal?.aborted) throw caller.signal.reason ?? cause;
		if (
			cause instanceof TimeoutError ||
			cause instanceof DownloadTooLongError ||
			cause instanceof DownloadTooLargeError
		)
			throw cause;
		// The deadline's own signal decides, not the rejection reason (a stalled body read may reject with anything).
		if (timedOut()) throw maybeSaved(new TimeoutError(), opts);
		if (receivingFile) throw new DownloadCutOffError(cause);
		throw maybeSaved(ApiError.transport(cause), opts);
	} finally {
		dispose();
		caller.cleanup();
	}
	// The BFF renewed the session for this call: the caller's permissions may be new. A load's read does not ask: the
	// (app) layout read the capabilities for this same request, after the hook's renewal. A renewal inside the load's
	// own read (Go refused the access token the layout's reads still took) leaves the page on the layout's slightly
	// older capabilities until the next renewal or navigation: what the person sees, never what Go allows (accepted,
	// security review 2026-12-10 M2).
	if (!via && response.headers.has(SESSION_RENEWED_HEADER)) void refreshCapabilities();
	// An accepted request is the proof the reload loop stop asks for (`hard-reset.ts`).
	// The call that ends a context says nothing about the page that follows it.
	if (!via && response.ok && typeof context === 'string' && path !== '/operator/scope')
		contextAccepted();
	if (blob !== undefined)
		return {
			blob,
			name: dispositionName(response.headers.get('content-disposition'))
		} satisfies DownloadedFile;
	const data = text.length > 0 ? safeJsonParse(text) : undefined;
	if (!response.ok) {
		const error = ApiError.fromResponse(
			via ? loadResponseHead(response) : response,
			(data ?? null) as ApiErrorBody | null
		);
		error.sentAs = context as string | undefined;
		const mayBeWritten = response.status >= 500 && !NOT_WRITTEN_CODES.has(error.code ?? '');
		throw mayBeWritten ? maybeSaved(error, opts) : error;
	}
	if (expectJson === true && data === undefined)
		throw maybeSaved(
			new SchemaError(`${method} ${path}`, [], {
				message: `expected a JSON body, got ${response.status} with an empty/non-JSON body`
			}),
			opts
		);
	// A body that may be absent (a 204) but, when there is one, must be JSON: an HTML page from a proxy
	// is never "nothing to show".
	if (expectJson === 'optional' && data === undefined && text.length > 0)
		throw maybeSaved(
			new SchemaError(`${method} ${path}`, [], {
				message: `expected a JSON body or none, got ${response.status} with a non-JSON body`
			}),
			opts
		);
	return data;
}

/**
 * A load's failed answer, as its error reads it. On the server Kit guards the headers of a load's response (reading
 * one the page does not serialise throws `load_response_header_not_serialized`, so the browser's replay cannot read a
 * header the server read). A failed read is never part of the first screen, so its correlation id and `Retry-After`
 * are read from a copy: the error keeps its type and its trace id for the log (`first-screen.ts`).
 */
function loadResponseHead(response: Response): ResponseHead {
	return { status: response.status, url: response.url, headers: new Headers(response.headers) };
}

export function parseWith<S extends z.ZodType>(
	schema: S,
	data: unknown,
	endpoint: string
): z.output<S> {
	const result = schema.safeParse(data);
	if (result.success) return result.data;
	const issues = result.error.issues.map(({ path, message }) => ({
		path: path.join('.'),
		message
	}));
	if (import.meta.env.DEV)
		console.error('[api] response does not match the Go contract', endpoint, issues);
	throw new SchemaError(endpoint, issues);
}

/** `parseWith` for a write's 2xx: the write happened, so a body that cannot be read says so. */
function parseWritten<S extends z.ZodType>(
	schema: S,
	data: unknown,
	endpoint: string,
	opts: RequestOptions | undefined
): z.output<S> {
	try {
		return parseWith(schema, data, endpoint);
	} catch (error) {
		throw maybeSaved(error as SchemaError, opts);
	}
}

type CommandOptions = RequestOptions & { headers: { 'X-Command-Id': string } };
/** The options of a write: required, with the header, when the path can be a route that requires the id. */
type WriteOptions<M extends WriteMethod, P extends string> =
	NeedsCommandId<M, P> extends true ? [opts: CommandOptions] : [opts?: RequestOptions];

const voidCall =
	<M extends WriteMethod>(method: M) =>
	async <P extends string>(
		path: P,
		...[body, opts]: NeedsCommandId<M, P> extends true
			? [body: unknown, opts: CommandOptions]
			: [body?: unknown, opts?: RequestOptions]
	): Promise<void> => {
		await send(verb(method), path, body, opts);
	};
const jsonCall =
	<M extends WriteMethod>(method: M) =>
	async <P extends string, S extends z.ZodType>(
		path: P,
		body: unknown,
		schema: S,
		...[opts]: WriteOptions<M, P>
	): Promise<z.output<S>> =>
		parseWritten(
			schema,
			await send(verb(method), path, body, opts, true),
			`${verb(method)} ${path}`,
			opts
		);

/**
 * A mutation (Go's ADR 0038 answer): 200/201 with the GET-identical DTO when the caller can read the
 * resource, else 204 with no body. `null` is that 204 (or an empty body): the write happened and there
 * is nothing to show, so the caller re-reads. A body that does not match the schema is still a SchemaError.
 */
const resourceCall =
	<M extends WriteMethod>(method: M) =>
	async <P extends string, S extends z.ZodType>(
		path: P,
		body: unknown,
		schema: S,
		...[opts]: WriteOptions<M, P>
	): Promise<z.output<S> | null> => {
		const data = await send(verb(method), path, body, opts, 'optional');
		return data === undefined ? null : parseWritten(schema, data, `${verb(method)} ${path}`, opts);
	};

/** The create envelope Go falls back to when the caller may not read the new record (ADR 0074): `201 {"id"}`. */
export interface CreatedId {
	id: string;
}
const createdIdSchema = z.object({ id: z.string().uuid() }).strict();

/**
 * A create (ADR 0074): 201 with the GET-identical DTO, 201 `{ "id" }` when the caller may not read the record or the
 * follow-up read failed after the commit, or 204. The id-only body is NOT parsed as the DTO (that would read as a
 * failure and the person would press again, making a second record): it comes back as `{ id }`, and `null` is a 204.
 * Any other body must match the schema, so a malformed DTO is still a SchemaError.
 */
const createCall =
	<M extends WriteMethod>(method: M) =>
	async <P extends string, S extends z.ZodType>(
		path: P,
		body: unknown,
		schema: S,
		...[opts]: WriteOptions<M, P>
	): Promise<z.output<S> | CreatedId | null> => {
		const endpoint = `${verb(method)} ${path}`;
		const data = await send(verb(method), path, body, opts, 'optional');
		if (data === undefined) return null;
		const idOnly =
			typeof data === 'object' && data !== null && Object.keys(data as object).join() === 'id';
		return idOnly
			? parseWritten(createdIdSchema, data, endpoint, opts)
			: parseWritten(schema, data, endpoint, opts);
	};

export const api = {
	get: async <S extends z.ZodType>(
		path: string,
		schema: S,
		opts?: RequestOptions
	): Promise<z.output<S>> =>
		parseWith(schema, await send('GET', path, undefined, opts, true), `GET ${path}`),
	/** Multipart upload (a `FormData`) through the same transport: CSRF, context fingerprint, error mapping. */
	postForm: async <P extends string, S extends z.ZodType>(
		path: P,
		form: FormData,
		schema: S,
		...[opts]: WriteOptions<'post', P>
	): Promise<z.output<S>> =>
		parseWritten(schema, await send('POST', path, form, opts, true), `POST ${path}`, opts),
	/**
	 * A download (an export): a `Blob` and the name from Content-Disposition: a plain link cannot carry the context header, this can. The
	 * caller names the type it expects and the Blob carries THAT, never whatever the response said
	 * (the bytes are only ever offered to the user as a file, not interpreted as a page). The deadline
	 * bounds the headers, not the body.
	 */
	getFile: async (path: string, type: string, opts?: RequestOptions): Promise<DownloadedFile> => {
		const file = (await send('GET', path, undefined, opts, false, true)) as DownloadedFile;
		return { blob: new Blob([file.blob], { type }), name: file.name };
	},
	/** `getFile` for an export Go serves as a POST (it records who downloaded). */
	postFile: async <P extends string>(
		path: P,
		type: string,
		...[opts]: WriteOptions<'post', P>
	): Promise<DownloadedFile> => {
		const file = (await send('POST', path, undefined, opts, false, true)) as DownloadedFile;
		return { blob: new Blob([file.blob], { type }), name: file.name };
	},
	post: voidCall('post'),
	put: voidCall('put'),
	patch: voidCall('patch'),
	delete: voidCall('delete'),
	postJson: jsonCall('post'),
	putJson: jsonCall('put'),
	patchJson: jsonCall('patch'),
	deleteJson: jsonCall('delete'),
	postResource: resourceCall('post'),
	createResource: createCall('post'),
	putResource: resourceCall('put'),
	patchResource: resourceCall('patch'),
	deleteResource: resourceCall('delete')
};

export { isApiError };
