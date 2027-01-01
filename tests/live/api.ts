/**
 * Plain HTTP for the live suite's set-up and clean-up, kept apart from Playwright so a unit test drives it
 * (tests/unit/live/api.test.ts): one call shape (`Api`), one retry rule (`answered`: a 429 is waited out for Go's
 * `Retry-After`, a version conflict is re-read), and the client for Go's own API that the global setup and teardown
 * use (`goApi`). The browser's twin, through the BFF as the signed-in page, is `liveApi` in live-spec-actions.ts.
 */

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH';

/** What one call answered. `retryAfterSeconds` is Go's `Retry-After`, when it sent one. */
export interface ApiAnswer {
	status: number;
	retryAfterSeconds?: number;
	body: unknown;
}

/** One call, by path (`/api/v1/...`): through the BFF as the page's person, or to Go with a token. */
export type Api = (method: Method, path: string, body?: unknown) => Promise<ApiAnswer>;

export interface RetryOptions {
	/** Tries per call before giving up (a 429 or a version conflict uses one each). */
	attempts?: number;
	/** The wait between tries, injected so a unit test does not sleep. */
	sleep?: (ms: number) => Promise<void>;
}

const MAX_WAIT_MS = 10_000;

/** The options with their defaults: four tries, a real sleep. */
export function retryOptions(options: RetryOptions = {}): Required<RetryOptions> {
	return {
		attempts: options.attempts ?? 4,
		sleep: options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
	};
}

const DAY_SECONDS = 86_400;
const IMF_FIXDATE = /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/;

/**
 * The live suite's one `Retry-After` reader (RFC 9110 section 10.2.3), for `goApi` and the browser's twin `liveApi`:
 * delta-seconds or an HTTP-date (IMF-fixdate), capped at a day; anything else is `undefined`. The app's own
 * `parseRetryAfter` (src/lib/api/api-errors.ts) is the same rule; it is not imported because its module pulls the i18n
 * runtime into the Playwright process.
 */
export function retryAfterOf(
	header: string | null | undefined,
	now: number = Date.now()
): number | undefined {
	const v = header?.trim();
	if (!v) return undefined;
	if (/^\d+$/.test(v)) return Math.min(Number(v), DAY_SECONDS);
	if (!IMF_FIXDATE.test(v)) return undefined;
	const at = Date.parse(v);
	if (Number.isNaN(at)) return undefined;
	return Math.min(Math.max(0, Math.ceil((at - now) / 1000)), DAY_SECONDS);
}

export const asRecord = (v: unknown): Record<string, unknown> =>
	typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};

const SCOPE_CONTEXT_IN_DATA = /["']?\bscopeContext["']?\s*:\s*"([^"\\]+)"/g;

/**
 * The tenant-context fingerprint (`x-lk-scope-context`) a page holds: the (app) layout's `scopeContext`, read from the
 * data SvelteKit inlines in the server's HTML. The API client sends that value on every call; a page's first screen is
 * read on the server (first-screen.ts), so no browser request carries it to be read off. Exactly one value, or a throw;
 * `invalid` (the BFF's fail-closed fingerprint: a scope cookie it cannot read, or no person) throws too, here rather
 * than as a refused call later.
 */
export function scopeContextIn(html: string): string {
	const found = new Set([...html.matchAll(SCOPE_CONTEXT_IN_DATA)].map((m) => m[1]!));
	if (found.size !== 1)
		throw new Error(
			`the page holds ${found.size === 0 ? 'no' : `${found.size} different`} scopeContext in its data`
		);
	const [value] = [...found] as [string];
	if (value === 'invalid')
		throw new Error('the page holds the invalid scopeContext: the BFF could not read its scope');
	return value;
}

/**
 * A client that sends a fresh `X-Command-Id` with every call: Go requires one on a repeatable write (a batch, a goods
 * receipt). Not for a test that reads the refusal of a missing id, or replays one.
 */
export function commandPerCall(clientWith: (headers: { 'x-command-id': string }) => Api): Api {
	return (method, path, body) =>
		clientWith({ 'x-command-id': crypto.randomUUID() })(method, path, body);
}

/**
 * The call's 2xx answer. A 429 is waited out (Go's `Retry-After`, 1 s without one, never more than 10 s) and tried
 * again; a 409 is tried again with the body `again` builds from it, when given. Anything else throws, naming the call
 * and the status (never a body: it may hold a person's details).
 */
export async function answered(
	api: Api,
	method: Method,
	path: string,
	firstBody: unknown,
	opts: Required<RetryOptions>,
	again?: (answer: ApiAnswer) => unknown
): Promise<ApiAnswer> {
	let body = firstBody;
	let last: ApiAnswer | undefined;
	for (let i = 0; i < opts.attempts; i++) {
		last = await api(method, path, body);
		if (last.status >= 200 && last.status < 300) return last;
		if (last.status === 429) {
			await opts.sleep(Math.min((last.retryAfterSeconds ?? 1) * 1000, MAX_WAIT_MS));
			continue;
		}
		if (last.status === 409 && again) {
			body = again(last);
			continue;
		}
		break;
	}
	const code = asRecord(last?.body).error;
	const refusal = typeof code === 'string' ? code : undefined;
	throw Object.assign(
		new Error(
			`${method} ${path} answered ${last?.status ?? 'nothing'}${refusal ? ` ${refusal}` : ''}`
		),
		{ status: last?.status, code: refusal }
	);
}

/** The operator's reason for entering the run's companies, sent by the setup's and the teardown's Go clients. */
export const LIVE_SCOPE_REASON =
	'LeadKart live suite: provisioning and retiring the run companies and people';

/**
 * Go's own API at `baseUrl` (LIVE_GO_API_URL), as the person whose access token is `token` (none: anonymous, the
 * sign-in). JSON in and out; a 4xx or 5xx is an answer, not a throw. `scopeReason` is the operator's reason for
 * entering a company (ADR 0076 P3), sent on every call as the BFF sends it: Go requires it when an operator's call
 * names a company other than their own (`/v1/tenants/{id}/...` or `X-Tenant-Id`) and ignores it otherwise.
 */
export function goApi(
	baseUrl: string,
	token?: string,
	send: typeof fetch = fetch,
	scopeReason?: string
): Api {
	return async (method, path, body) => {
		const response = await send(`${baseUrl}${path}`, {
			method,
			headers: {
				accept: 'application/json',
				...(body === undefined ? {} : { 'content-type': 'application/json' }),
				...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
				...(scopeReason === undefined ? {} : { 'x-tenant-scope-reason': scopeReason })
			},
			...(body === undefined ? {} : { body: JSON.stringify(body) }),
			signal: AbortSignal.timeout(15_000)
		});
		const retryAfter = retryAfterOf(response.headers.get('retry-after'));
		const text = await response.text();
		return {
			status: response.status,
			...(retryAfter === undefined ? {} : { retryAfterSeconds: retryAfter }),
			body: text === '' ? null : parseJson(text)
		};
	};
}

function parseJson(text: string): unknown {
	try {
		return JSON.parse(text) as unknown;
	} catch {
		return null;
	}
}
