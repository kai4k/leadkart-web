/**
 * The tenant-context fingerprint of the signed-in browser, computed the way the server does it
 * (`scopeFingerprint` in src/lib/server/scope.ts): HMAC-SHA256 with the server's scope secret over
 * `scope-context:<person id>:<tenant id | none>`, then `:impersonation:<session id>` while the BFF holds a session's
 * token (`lk_imp`, its `act.session_id`). Written out here on purpose: a spec that speaks to
 * the proxy needs a value it can trust independently of the code under test, and this pins the
 * format. The secret is the one helpers/servers.ts gives each worker's e2e server.
 *
 * It describes the COOKIES' current context (what the proxy compares against), read from the
 * browser context's cookies; a spec that wants "the context a tab showed earlier" calls this
 * before the cookie changes and keeps the value.
 */
import { createHmac } from 'node:crypto';
import type { BrowserContext } from '@playwright/test';

export const E2E_SCOPE_COOKIE_SECRET = 'e2e-only-scope-cookie-secret-0123456789abcdef';

export const SCOPE_CONTEXT_HEADER = 'x-lk-scope-context';

const decodePart = (jwtLike: string, index: number): Record<string, unknown> =>
	JSON.parse(Buffer.from(jwtLike.split('.')[index] ?? '', 'base64url').toString('utf8')) as Record<
		string,
		unknown
	>;

export async function currentFingerprint(context: BrowserContext): Promise<string> {
	const cookies = await context.cookies();
	const access = cookies.find((c) => c.name === 'lk_access')?.value;
	if (!access) return 'invalid';
	try {
		const person = String(decodePart(access, 1).sub ?? '');
		const scope = cookies.find((c) => c.name === 'lk_op_tenant')?.value;
		const tenant = scope ? String(decodePart(scope, 0).id ?? 'none') : 'none';
		const imp = cookies.find((c) => c.name === 'lk_imp')?.value;
		const act = imp ? (decodePart(imp, 1).act as { session_id?: string } | undefined) : undefined;
		const held = act?.session_id ? `:impersonation:${act.session_id}` : '';
		return createHmac('sha256', E2E_SCOPE_COOKIE_SECRET)
			.update(`scope-context:${person}:${tenant}${held}`)
			.digest('base64url');
	} catch {
		// A spec that signs in with a token that is not a decodable JWT has no person to name.
		return 'invalid';
	}
}
