/**
 * Puts the Super Admin's own company profile back through the app's API, not its UI. A cleanup that drives the same
 * pages as the test fails with it (the page that just hit Go's rate limit, or the error page, is not a form to fill):
 * the company then keeps a `live-*` name and every later run starts from it. This is plain HTTP through the BFF, so a
 * 429 is waited out (Go's `Retry-After`) and a stale version is re-read; nothing here knows Playwright, so it is
 * unit-tested (tests/unit/live/restore.test.ts) and `helpers.ts` wires it to the browser's session.
 */

/** What one call to the app's API answered. `retryAfterSeconds` is Go's `Retry-After`, when it sent one. */
export interface ApiAnswer {
	status: number;
	retryAfterSeconds?: number;
	body: unknown;
}

/** One call through the BFF (`/api/...`) as the signed-in person. */
export type Api = (method: 'GET' | 'PATCH', path: string, body?: unknown) => Promise<ApiAnswer>;

export interface RestoreOptions {
	/** Tries per call before giving up (a 429 or a version conflict uses one each). */
	attempts?: number;
	/** The wait between tries, injected so a unit test does not sleep. */
	sleep?: (ms: number) => Promise<void>;
}

const MAX_WAIT_MS = 10_000;

const asRecord = (v: unknown): Record<string, unknown> =>
	typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};

async function ok(
	api: Api,
	method: 'GET' | 'PATCH',
	path: string,
	firstBody: unknown,
	opts: Required<RestoreOptions>,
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
	throw new Error(`${method} ${path} answered ${last?.status ?? 'nothing'}`);
}

/**
 * Sets the caller's own company's legal and display names: reads its id from the capabilities and its version from the
 * tenant, then PATCHes the profile against that version (re-reading it on a 409 `tenant_version_conflict`, which
 * carries `current_version`).
 */
export async function restoreTenantProfile(
	api: Api,
	values: { legal_name: string; display_name: string },
	options: RestoreOptions = {}
): Promise<void> {
	const opts = {
		attempts: options.attempts ?? 4,
		sleep: options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
	};
	const caps = await ok(api, 'GET', '/api/v1/auth/me/capabilities', undefined, opts);
	const id = asRecord(caps.body).tenant_id;
	if (typeof id !== 'string') throw new Error('capabilities carry no tenant_id');
	const path = `/api/v1/tenants/${id}`;
	const tenant = await ok(api, 'GET', path, undefined, opts);
	const version = asRecord(tenant.body).version;
	if (typeof version !== 'number') throw new Error('the tenant carries no version');
	await ok(
		api,
		'PATCH',
		`${path}/profile`,
		{ ...values, expected_version: version },
		opts,
		(answer) => {
			const current = asRecord(answer.body).current_version;
			return { ...values, expected_version: typeof current === 'number' ? current : version };
		}
	);
}
