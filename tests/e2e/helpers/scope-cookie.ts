import { createHmac } from 'node:crypto';
import { TEST_PERSON_ID } from './fake-jwt.ts';
import { E2E_SCOPE_COOKIE_SECRET } from './scope-fingerprint.ts';

/**
 * Mint a signed `lk_op_tenant` cookie value for e2e specs.
 *
 * The app's signer (src/lib/server/scope.ts) reads SvelteKit-only config, so
 * it is not importable under Playwright. This replicates its two lines:
 * base64url(JSON payload) + '.' + base64url(HMAC-SHA256('scope-cookie:' + payload, secret)). The payload carries
 * `pid`, the person the cookie is bound to (the e2e session's person unless a spec says otherwise),
 * and `reason`, why they entered (ADR 0076 P3; sent to Go as X-Tenant-Scope-Reason). `reason`
 * null is the caller's own company (no reason, no header): the app reads it as valid only while
 * the session's tenant is `scope.id`.
 * The secret is the SCOPE_COOKIE_SECRET helpers/servers.ts gives each worker's server.
 */
export function mintScopeCookie(
	scope: { id: string; slug: string; display_name: string },
	expiresInSeconds: number,
	personId: string = TEST_PERSON_ID,
	reason: string | null = 'Customer support request: e2e support ticket'
): string {
	const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
	const payload = Buffer.from(JSON.stringify({ ...scope, exp, pid: personId, reason })).toString(
		'base64url'
	);
	const sig = createHmac('sha256', E2E_SCOPE_COOKIE_SECRET)
		.update(`scope-cookie:${payload}`)
		.digest('base64url');
	return `${payload}.${sig}`;
}
