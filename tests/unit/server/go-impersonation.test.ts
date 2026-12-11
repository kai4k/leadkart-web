/**
 * `goFetch` (server loads and form actions, the SSR first screen's capabilities) while an impersonation session is
 * held: the same route table as the proxy, never X-Tenant-Id beside the scoped token, and a Go 401 to the scoped
 * token drops it without a refresh; a read is then replayed once as the operator (the page being rendered is
 * rendered for the operator: its fingerprint is computed after), a write is answered as Go answered it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Cookies } from '@sveltejs/kit';
import { goFetch } from '#lib/server/go.ts';
import { setOperatorScope } from '#lib/server/scope.ts';

const OPERATOR = '00000000-0000-4000-8000-00000000a001';
const SESSION = '00000000-0000-4000-8000-00000000c001';
const seg = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims: Record<string, unknown>) => `${seg({ alg: 'none' })}.${seg(claims)}.sig`;
const ACCESS = jwt({ sub: OPERATOR, tenant_id: 't-home', membership_id: 'm1', exp: 4_000_000_000 });
const SCOPED = jwt({
	sub: OPERATOR,
	tenant_id: 't-target',
	membership_id: 'synthetic',
	exp: 4_000_000_000,
	act: { sub: OPERATOR, session_id: SESSION, reason: 'ticket 4412 support' }
});

function jar(values: Record<string, string>) {
	const store = new Map(Object.entries(values));
	return {
		store,
		api: {
			get: (n: string) => store.get(n),
			set: (n: string, v: string) => void store.set(n, v),
			delete: (n: string) => void store.delete(n)
		} as unknown as Cookies
	};
}

let fetchFn: ReturnType<typeof vi.fn>;
beforeEach(() => {
	fetchFn = vi.fn(() => Promise.resolve(Response.json({ ok: true })));
	vi.stubGlobal('fetch', fetchFn);
});
afterEach(() => vi.unstubAllGlobals());

const headersOf = (i = 0) =>
	(fetchFn.mock.calls[i]![1] as RequestInit).headers as Record<string, string>;
const urlOf = (i = 0) => String(fetchFn.mock.calls[i]![0]);
const stale = () =>
	new Response(JSON.stringify({ error: 'stale_token' }), {
		status: 401,
		headers: { 'www-authenticate': 'Bearer realm="leadkart"' }
	});

describe('goFetch while a session is held', () => {
	it('capabilities and tenant routes go out as the company; platform routes as the operator', async () => {
		const c = jar({ lk_access: ACCESS, lk_imp: SCOPED });
		await goFetch(c.api, '/v1/auth/me/capabilities', { scoped: false });
		await goFetch(c.api, '/v1/users?status=active');
		await goFetch(c.api, '/v1/platform/tenants');
		await goFetch(c.api, '/v1/auth/change-password', { method: 'POST', body: '{}', scoped: false });
		expect(headersOf(0).authorization).toBe(`Bearer ${SCOPED}`);
		expect(headersOf(1).authorization).toBe(`Bearer ${SCOPED}`);
		expect(headersOf(2).authorization).toBe(`Bearer ${ACCESS}`);
		expect(headersOf(3).authorization).toBe(`Bearer ${ACCESS}`);
	});

	it('never X-Tenant-Id beside the scoped token', async () => {
		const c = jar({ lk_access: ACCESS });
		setOperatorScope(
			c.api,
			{ id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301', slug: 'beta', display_name: 'Beta' },
			'Customer support request: ticket 4412'
		);
		c.store.set('lk_imp', SCOPED);
		await goFetch(c.api, '/v1/users');
		expect(headersOf().authorization).toBe(`Bearer ${SCOPED}`);
		expect(headersOf()['x-tenant-id']).toBeUndefined();
		expect(headersOf()['x-tenant-scope-reason']).toBeUndefined();
	});

	it('a 401 to the scoped token on a read: the token goes, no refresh, the read is replayed once as the operator', async () => {
		const c = jar({ lk_access: ACCESS, lk_refresh: 'r1', lk_imp: SCOPED });
		fetchFn.mockResolvedValueOnce(stale());
		const resp = await goFetch(c.api, '/v1/auth/me/capabilities', { scoped: false });
		expect(resp.status).toBe(200);
		expect(fetchFn).toHaveBeenCalledTimes(2);
		expect(urlOf(1)).toContain('/api/v1/auth/me/capabilities');
		expect(headersOf(1).authorization).toBe(`Bearer ${ACCESS}`);
		expect(c.store.has('lk_imp')).toBe(false);
		expect(c.store.get('lk_refresh')).toBe('r1'); // nothing refreshed
	});

	it('a 401 to the scoped token on a write: the token goes and the 401 is answered, never replayed as the operator', async () => {
		const c = jar({ lk_access: ACCESS, lk_refresh: 'r1', lk_imp: SCOPED });
		fetchFn.mockResolvedValueOnce(stale());
		const resp = await goFetch(c.api, '/v1/users', { method: 'POST', body: '{}' });
		expect(resp.status).toBe(401);
		expect(fetchFn).toHaveBeenCalledTimes(1);
		expect(c.store.has('lk_imp')).toBe(false);
		expect(c.store.get('lk_refresh')).toBe('r1');
	});
});
