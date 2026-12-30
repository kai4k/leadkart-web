/**
 * The ONE server-side way to read the caller's capabilities from Go. Used by
 * the (app) layout load and by form actions, which are a separate entry point
 * from loads and so must authorise themselves.
 */
import { error, isHttpError, isRedirect, type Cookies } from '@sveltejs/kit';
// Schema module imported directly: the auth barrel re-exports .svelte components.
import type { z } from 'zod';
import { capabilitiesSchema } from '#lib/features/auth/schemas.ts';
import { discardGoBody, goFetch, readGoJson } from './go-fetch.ts';
import { throwGoRateLimited } from './go-rate-limit.ts';
import { upstreamStatus } from './proxy.ts';
import { currentCorrelationId, currentRouteId } from './correlation.ts';
import { log } from './log.ts';

type Capabilities = z.output<typeof capabilitiesSchema>;

const UNREADABLE = 'The service answered in a way this app cannot read. Please try again later.';

/**
 * Capabilities of the signed-in caller, or `null` when Go answered without
 * usable ones (401 after refresh, other 4xx, empty body). Throws 429 with Go's wait when Go answered 429 (its
 * per-member rate limit, `throwGoRateLimited`) and 503 when it answered 5xx (the session is fine either way:
 * Go is busy or faulty). Throws 502 when Go answered 2xx with a
 * body that does not match the contract (signing in again would not help), 504 when
 * Go is too slow and 503 when it is unreachable: the session is fine, so
 * callers must not bounce the user to /signin.
 *
 * `requireAuth: false` so a failed refresh yields `null` instead of a redirect;
 * `scoped: false` because capabilities describe the caller, never the scoped tenant. While an impersonation session is
 * held the caller is the company the session acts as (the scoped token), unless `asOperator`: the operator's own,
 * for the BFF's checks about the OPERATOR (the scope entry).
 */
export async function loadCapabilities(
	cookies: Cookies,
	opts: { asOperator?: boolean } = {}
): Promise<Capabilities | null> {
	let body: unknown;
	try {
		const resp = await goFetch(cookies, '/v1/auth/me/capabilities', {
			requireAuth: false,
			scoped: false,
			...(opts.asOperator ? { asOperator: true } : {})
		});
		// 429 (Go's per-member rate limit) and 5xx say nothing about the session: "try again", never a sign-in bounce.
		if (!resp.ok) {
			// a 429 is the app's own 429 with Go's wait: "Try again in N seconds", not "Error 503" (it drops the body)
			if (resp.status === 429) throwGoRateLimited(resp);
			// the body is never read: drop it, or the connection is held until garbage collection
			discardGoBody(resp);
			if (resp.status >= 500) throw error(503, 'Service temporarily unavailable');
			return null;
		}
		body = await readGoJson<unknown>(resp);
	} catch (err) {
		if (isRedirect(err) || isHttpError(err)) throw err;
		if (err instanceof SyntaxError) throw error(502, UNREADABLE); // 2xx, but not JSON
		// 503 (not 502) for a plain transport failure: the session is intact, a reload retries.
		if (upstreamStatus(err) === 504) throw error(504, 'Service temporarily unavailable');
		throw error(503, 'Service temporarily unavailable');
	}
	if (body === null) return null;
	const parsed = capabilitiesSchema.safeParse(body);
	if (parsed.success) return parsed.data;
	// A contract mismatch must be visible, not a silent sign-out loop (signing in again would hit
	// the same body). Paths and Zod's messages only — never the values (they are the caller's identity).
	const issues = parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
	log('error', `capabilities answer does not match the contract: ${issues.join('; ')}`, {
		correlation_id: currentCorrelationId(),
		route: currentRouteId()
	});
	throw error(502, UNREADABLE);
}
