/**
 * Puts the spec file's own company profile back through the app's API, not its UI. A cleanup that drives the same
 * pages as the test fails with it (the page that just hit Go's rate limit, or the error page, is not a form to fill):
 * the company then keeps a `live-*` name and every later run starts from it. This is plain HTTP through the BFF, so a
 * 429 is waited out (Go's `Retry-After`) and a stale version is re-read (`answered`, api.ts); nothing here knows
 * Playwright, so it is unit-tested (tests/unit/live/restore.test.ts) and `live-spec-actions.ts` wires it to the browser's session.
 */
import { answered, asRecord, retryOptions, type Api, type RetryOptions } from './api.ts';

export type { Api, ApiAnswer } from './api.ts';

/**
 * Sets the caller's own company's legal and display names: reads its id from the capabilities and its version from the
 * tenant, then PATCHes the profile against that version (re-reading it on a 409 `tenant_version_conflict`, which
 * carries `current_version`).
 */
export async function restoreTenantProfile(
	api: Api,
	values: { legal_name: string; display_name: string },
	options: RetryOptions = {}
): Promise<void> {
	const opts = retryOptions(options);
	const caps = await answered(api, 'GET', '/api/v1/auth/me/capabilities', undefined, opts);
	const id = asRecord(caps.body).tenant_id;
	if (typeof id !== 'string') throw new Error('capabilities carry no tenant_id');
	const path = `/api/v1/tenants/${id}`;
	const tenant = await answered(api, 'GET', path, undefined, opts);
	const version = asRecord(tenant.body).version;
	if (typeof version !== 'number') throw new Error('the tenant carries no version');
	await answered(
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
