/**
 * The proxy while an impersonation session is held (ADR 0045; BFF_API_CHANGES 3, rows 35 / 58 / 66): the scoped
 * token goes out for the tenant plane and never beside X-Tenant-Id, the operator's own for the rest; the create
 * answer holds the session (and ends any operator scope), its DELETE ends it; a Go 401 to the scoped token drops it
 * without a refresh; the browser cannot choose or inject a token.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateImpersonationSessionResponse } from '#lib/api/generated/contract/platform.ts';
import { fake, fakeImpersonationSession } from '../../support/fake/vitest.ts';
import { DELETE, GET, POST } from '../../../src/routes/api/[...path]/+server.ts';
import { scopeFingerprint, readOperatorScope, setOperatorScope } from '#lib/server/scope.ts';
import { SCOPE_CONTEXT_HEADER } from '#lib/api/scope-header.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const OPERATOR = '00000000-0000-4000-8000-00000000a001';
const SESSION = '00000000-0000-4000-8000-00000000c001';
const TENANT = {
	id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
	slug: 'beta-meds',
	display_name: 'Beta Meds'
};
const seg = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims: Record<string, unknown>) => `${seg({ alg: 'none' })}.${seg(claims)}.sig`;
const ACCESS = jwt({ sub: OPERATOR, tenant_id: 't-home', membership_id: 'm1', exp: 4_000_000_000 });
const scoped = (session = SESSION) =>
	jwt({
		sub: OPERATOR,
		tenant_id: TENANT.id,
		membership_id: 'synthetic',
		exp: 4_000_000_000,
		aud: ['leadkart-impersonation'],
		act: { sub: OPERATOR, session_id: session, reason: 'ticket 4412 support' }
	});

function newJar(extra: Record<string, string> = {}) {
	const store = new Map<string, string>([
		['lk_access', ACCESS],
		['lk_refresh', 'refresh-1'],
		['lk_csrf', 'csrf-1'],
		...Object.entries(extra)
	]);
	return {
		store,
		api: cookiesFrom({
			get: (n: string) => store.get(n),
			set: (n: string, v: string) => void store.set(n, v),
			delete: (n: string) => void store.delete(n)
		})
	};
}
type Jar = ReturnType<typeof newJar>;
const fp = (jar: Jar) => scopeFingerprint(readOperatorScope(jar.api), jar.api);

let upstream: ReturnType<typeof vi.fn>;
beforeEach(() => {
	upstream = vi.fn(() => Promise.resolve(Response.json({ ok: true })));
	vi.stubGlobal('fetch', upstream);
});
afterEach(() => vi.unstubAllGlobals());

function call(
	jar: Jar,
	path: string,
	opts: {
		method?: 'GET' | 'POST' | 'DELETE';
		context?: string;
		headers?: Record<string, string>;
		body?: unknown;
	} = {}
) {
	const method = opts.method ?? 'GET';
	const headers = new Headers(opts.headers);
	headers.set(SCOPE_CONTEXT_HEADER, opts.context ?? fp(jar));
	if (method !== 'GET') headers.set('x-csrf-token', 'csrf-1');
	const handler = method === 'GET' ? GET : method === 'POST' ? POST : DELETE;
	return handler(
		eventFrom({
			request: new Request(`http://app/api/${path}`, {
				method,
				headers,
				body: method === 'GET' ? undefined : JSON.stringify(opts.body ?? {})
			}),
			params: { path },
			cookies: jar.api,
			getClientAddress: () => '203.0.113.9'
		})
	);
}

const sent = (i = 0) => (upstream.mock.calls[i]![1] as RequestInit).headers as Headers;
const bearer = (i = 0) => sent(i).get('authorization');

describe('which token goes out while a session is held', () => {
	it('a tenant-plane read and write go out as the company, without X-Tenant-Id', async () => {
		const jar = newJar({ lk_imp: scoped() });
		expect((await call(jar, 'v1/users')).status).toBe(200);
		expect((await call(jar, 'v1/users', { method: 'POST' })).status).toBe(200);
		for (const i of [0, 1]) {
			expect(bearer(i)).toBe(`Bearer ${scoped()}`);
			expect(sent(i).get('x-tenant-id')).toBeNull();
			expect(sent(i).get('x-tenant-scope-reason')).toBeNull();
		}
	});

	it('the marketplace and the wallet go out as the company, the purchase too (Go refuses it the session); every platform route as the operator', async () => {
		const jar = newJar({ lk_imp: scoped() });
		await call(jar, 'v1/lead-wallet');
		await call(jar, 'v1/marketplace/purchases', { method: 'POST' });
		await call(jar, 'v1/platform/impersonation/sessions');
		await call(jar, 'v1/platform/tenants');
		expect(bearer(0)).toBe(`Bearer ${scoped()}`);
		expect(bearer(1)).toBe(`Bearer ${scoped()}`);
		expect(bearer(2)).toBe(`Bearer ${ACCESS}`);
		expect(bearer(3)).toBe(`Bearer ${ACCESS}`);
	});

	it("the operator's own account goes out as the operator", async () => {
		const jar = newJar({ lk_imp: scoped() });
		await call(jar, 'v1/auth/sessions');
		expect(bearer()).toBe(`Bearer ${ACCESS}`);
	});

	it('no session held: the operator token, as before', async () => {
		const jar = newJar();
		await call(jar, 'v1/users');
		expect(bearer()).toBe(`Bearer ${ACCESS}`);
	});

	it('never X-Tenant-Id beside the scoped token, even if a scope cookie were present too', async () => {
		const jar = newJar();
		setOperatorScope(jar.api, TENANT, 'Customer support request: ticket 4412');
		jar.store.set('lk_imp', scoped());
		await call(jar, 'v1/users', { method: 'POST' });
		expect(bearer()).toBe(`Bearer ${scoped()}`);
		expect(sent().get('x-tenant-id')).toBeNull();
		expect(sent().get('x-tenant-scope-reason')).toBeNull();
	});

	it('a token left behind by another person is never sent', async () => {
		const jar = newJar({
			lk_imp: jwt({
				sub: 'someone-else',
				tenant_id: TENANT.id,
				membership_id: 'x',
				exp: 4_000_000_000,
				act: { sub: 'someone-else', session_id: SESSION }
			})
		});
		await call(jar, 'v1/users');
		expect(bearer()).toBe(`Bearer ${ACCESS}`);
	});
});

describe('the browser cannot choose or inject a token', () => {
	it.each([
		['authorization', 'Bearer forged'],
		['x-impersonation-token', scoped('forged')],
		['x-lk-bearer', 'impersonation'],
		['x-tenant-id', TENANT.id]
	])('a browser %s header is ignored', async (name, value) => {
		const held = newJar({ lk_imp: scoped() });
		await call(held, 'v1/platform/tenants', { headers: { [name]: value } });
		expect(bearer()).toBe(`Bearer ${ACCESS}`);
		const none = newJar();
		await call(none, 'v1/users', { headers: { [name]: value } });
		expect(bearer(1)).toBe(`Bearer ${ACCESS}`);
		for (const i of [0, 1]) {
			expect(sent(i).get('x-impersonation-token')).toBeNull();
			expect(sent(i).get('x-lk-bearer')).toBeNull();
			expect(sent(i).get('x-tenant-id')).toBeNull();
		}
	});
});

describe('the context fingerprint covers the held session', () => {
	it('a page loaded before the session started is refused once it is held (409, Go never called)', async () => {
		const jar = newJar();
		const before = fp(jar);
		jar.store.set('lk_imp', scoped());
		for (const method of ['GET', 'POST'] as const) {
			const res = await call(jar, 'v1/users', { method, context: before });
			expect(res.status).toBe(409);
			expect(await res.json()).toMatchObject({ error: 'scope_changed' });
		}
		expect(upstream).not.toHaveBeenCalled();
	});

	it('a page that showed the session is refused once it is gone: nothing it sends goes out as the operator', async () => {
		const jar = newJar({ lk_imp: scoped() });
		const during = fp(jar);
		jar.store.delete('lk_imp');
		const res = await call(jar, 'v1/users', { method: 'POST', context: during });
		expect(res.status).toBe(409);
		expect(upstream).not.toHaveBeenCalled();
	});

	it('another session than the page showed is another context', () => {
		const jar = newJar({ lk_imp: scoped() });
		const first = fp(jar);
		jar.store.set('lk_imp', scoped('00000000-0000-4000-8000-00000000c002'));
		expect(fp(jar)).not.toBe(first);
	});
});

const CREATE = 'v1/platform/impersonation/sessions';
/** Go's create answer (the generated record), its session and token pinned; `overrides` may break it on purpose. */
const created = (overrides: Record<string, unknown> = {}) => ({
	...fake(CreateImpersonationSessionResponse, {
		session_id: SESSION,
		access_token: scoped(),
		expires_at_utc: new Date(Date.now() + 30 * 60_000).toISOString(),
		access_token_expires_at_utc: new Date(Date.now() + 30 * 60_000).toISOString()
	}),
	...overrides
});

describe('starting a session through the proxy', () => {
	it('holds the token, ends the operator scope, scrubs the body and answers the new context', async () => {
		const jar = newJar();
		setOperatorScope(jar.api, TENANT, 'Customer support request: ticket 4412');
		upstream.mockResolvedValueOnce(Response.json(created(), { status: 201 }));
		const res = await call(jar, CREATE, {
			method: 'POST',
			body: { target_tenant_id: TENANT.id, reason: 'ticket 4412 support' }
		});
		expect(res.status).toBe(201);
		expect(bearer()).toBe(`Bearer ${ACCESS}`); // opened as the operator
		expect(jar.store.get('lk_imp')).toBe(scoped());
		expect(jar.store.has('lk_op_tenant')).toBe(false);
		const body = (await res.json()) as Record<string, unknown>;
		expect(body).not.toHaveProperty('access_token');
		expect(body).not.toHaveProperty('token_type');
		expect(JSON.stringify(body)).not.toContain(scoped());
		expect(body).toMatchObject({ session_id: SESSION });
		// the fingerprint of the context the cookies name now: the held session, no scope
		expect(body.scope_context).toBe(fp(jar));
		expect(body.scope_context).toBe(scopeFingerprint({ state: 'none' }, jar.api));
	});

	it('an answer that cannot be held is a 502: no cookie, no token in the body, the scope kept, the session ended at Go', async () => {
		const jar = newJar();
		setOperatorScope(jar.api, TENANT, 'Customer support request: ticket 4412');
		upstream
			.mockResolvedValueOnce(
				Response.json(created({ access_token: scoped('another-session') }), { status: 201 })
			)
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		const res = await call(jar, CREATE, { method: 'POST' });
		expect(res.status).toBe(502);
		expect(JSON.stringify(await res.json())).not.toContain('another-session');
		expect(jar.store.has('lk_imp')).toBe(false);
		expect(jar.store.has('lk_op_tenant')).toBe(true);
		// Go opened it: nobody holds it, so it ends (best effort, the operator's token, never beside the scope)
		expect(upstream).toHaveBeenCalledTimes(2);
		expect(String(upstream.mock.calls[1]![0])).toContain(`/api/${CREATE}/${SESSION}`);
		expect((upstream.mock.calls[1]![1] as RequestInit).method).toBe('DELETE');
		const ended = (upstream.mock.calls[1]![1] as RequestInit).headers as Record<string, string>;
		expect(ended.authorization).toBe(`Bearer ${ACCESS}`);
		expect(ended['x-tenant-id']).toBeUndefined();
	});

	it('a replayed create answer ({ session_id }, no token) holds nothing and ends that session at Go', async () => {
		const jar = newJar();
		upstream
			.mockResolvedValueOnce(Response.json({ session_id: SESSION }, { status: 201 }))
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		const res = await call(jar, CREATE, { method: 'POST' });
		expect(res.status).toBe(502);
		expect(jar.store.has('lk_imp')).toBe(false);
		expect(String(upstream.mock.calls[1]![0])).toContain(`/api/${CREATE}/${SESSION}`);
		expect((upstream.mock.calls[1]![1] as RequestInit).method).toBe('DELETE');
	});

	it('a create with no answer (Go too slow): the sessions this operator just opened on that company end', async () => {
		const jar = newJar();
		upstream
			.mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError'))
			.mockResolvedValueOnce(
				Response.json({
					sessions: [
						fakeImpersonationSession(
							{
								session_id: SESSION,
								operator_id: OPERATOR,
								target_tenant_id: TENANT.id,
								created_at: new Date().toISOString()
							},
							{ lenient: true }
						)
					]
				})
			)
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		const res = await call(jar, CREATE, {
			method: 'POST',
			body: { target_tenant_id: TENANT.id, reason: 'ticket 4412 support' }
		});
		expect([502, 504]).toContain(res.status);
		expect(upstream).toHaveBeenCalledTimes(3);
		expect(String(upstream.mock.calls[1]![0])).toMatch(
			/\/api\/v1\/platform\/impersonation\/sessions$/
		);
		expect(String(upstream.mock.calls[2]![0])).toContain(`/api/${CREATE}/${SESSION}`);
		expect(jar.store.has('lk_imp')).toBe(false);
	});

	it('a second create while a session is held is refused before Go (409 impersonation_active): one session at a time', async () => {
		const jar = newJar({ lk_imp: scoped() });
		const res = await call(jar, CREATE, { method: 'POST' });
		expect(res.status).toBe(409);
		expect(await res.json()).toMatchObject({ error: 'impersonation_active' });
		expect(upstream).not.toHaveBeenCalled();
		expect(jar.store.get('lk_imp')).toBe(scoped());
	});

	it("opened from inside an operator scope: the session calls carry no X-Tenant-Id (they are the operator's, platform-wide)", async () => {
		const jar = newJar();
		setOperatorScope(jar.api, TENANT, 'Customer support request: ticket 4412');
		upstream.mockResolvedValueOnce(Response.json(created(), { status: 201 }));
		await call(jar, CREATE, { method: 'POST' });
		expect(sent().get('x-tenant-id')).toBeNull();
		expect(sent().get('x-tenant-scope-reason')).toBeNull();
	});

	it("a refused create (Go's 409 tenant_not_active) holds nothing and is relayed", async () => {
		const jar = newJar();
		upstream.mockResolvedValueOnce(Response.json({ error: 'tenant_not_active' }, { status: 409 }));
		const res = await call(jar, CREATE, { method: 'POST' });
		expect(res.status).toBe(409);
		expect(jar.store.has('lk_imp')).toBe(false);
	});
});

describe('ending the held session through the proxy', () => {
	const END = `${CREATE}/${SESSION}`;

	it('Go 204: the cookie goes and the answer is the new context, sent as the operator', async () => {
		const jar = newJar({ lk_imp: scoped() });
		upstream.mockResolvedValueOnce(new Response(null, { status: 204 }));
		const res = await call(jar, END, { method: 'DELETE' });
		expect(bearer()).toBe(`Bearer ${ACCESS}`);
		expect(res.status).toBe(200);
		expect(jar.store.has('lk_imp')).toBe(false);
		expect(await res.json()).toEqual({ scope_context: fp(jar) });
	});

	it('ending another session (not the held one) keeps the held one and relays 204', async () => {
		const jar = newJar({ lk_imp: scoped() });
		upstream.mockResolvedValueOnce(new Response(null, { status: 204 }));
		const res = await call(jar, `${CREATE}/00000000-0000-4000-8000-00000000c009`, {
			method: 'DELETE'
		});
		expect(res.status).toBe(204);
		expect(jar.store.get('lk_imp')).toBe(scoped());
	});

	it('a refused end keeps the session', async () => {
		const jar = newJar({ lk_imp: scoped() });
		upstream.mockResolvedValueOnce(Response.json({ error: 'forbidden' }, { status: 403 }));
		const res = await call(jar, END, { method: 'DELETE' });
		expect(res.status).toBe(403);
		expect(jar.store.get('lk_imp')).toBe(scoped());
	});
});

describe("Go's 401 to the scoped token (stale_token: the session ended or expired)", () => {
	const stale = () =>
		new Response(JSON.stringify({ error: 'stale_token' }), {
			status: 401,
			headers: { 'www-authenticate': 'Bearer realm="leadkart"', 'content-type': 'application/json' }
		});

	const unauthenticated = () => Response.json({ error: 'unauthenticated' }, { status: 401 });
	const END = `/api/v1/platform/impersonation/sessions/${SESSION}`;

	it.each([
		['GET', 'stale_token', stale, false],
		['POST', 'stale_token', stale, false],
		// Go's 401 for an audience or actor mismatch may come without the challenge: the scoped token is refused all the
		// same, but the session may still be live at Go, so the BFF ends it (one idempotent DELETE as the operator)
		['GET', 'no challenge', unauthenticated, true],
		['POST', 'no challenge', unauthenticated, true]
	] as const)(
		'%s, %s: the cookie goes, no refresh and no replay, and the page is told its context changed',
		async (method, _label, refusal, ends) => {
			const jar = newJar({ lk_imp: scoped() });
			upstream.mockResolvedValueOnce(refusal());
			const res = await call(jar, 'v1/users', { method });
			expect(res.status).toBe(409);
			expect(await res.json()).toMatchObject({ error: 'scope_changed' });
			// no refresh call, no replay as the operator: only the session's end, when Go may not have ended it
			expect(upstream).toHaveBeenCalledTimes(ends ? 2 : 1);
			if (ends) {
				expect(String(upstream.mock.calls[1]![0])).toContain(END);
				expect((upstream.mock.calls[1]![1] as RequestInit).method).toBe('DELETE');
				expect((upstream.mock.calls[1]![1] as RequestInit).headers).toMatchObject({
					authorization: `Bearer ${ACCESS}`
				});
			}
			expect(jar.store.has('lk_imp')).toBe(false);
			expect(jar.store.get('lk_access')).toBe(ACCESS); // the operator's session is untouched
			expect(jar.store.get('lk_refresh')).toBe('refresh-1');
		}
	);

	it('a 401 to the operator token while a session is held still renews the operator session once', async () => {
		const jar = newJar({ lk_imp: scoped() });
		upstream
			.mockResolvedValueOnce(stale()) // the platform call, as the operator
			.mockResolvedValueOnce(
				Response.json({ access_token: ACCESS, refresh_token: 'refresh-2' }) // /auth/refresh
			)
			.mockResolvedValueOnce(Response.json({ ok: true })); // the replay
		const res = await call(jar, 'v1/platform/tenants');
		expect(res.status).toBe(200);
		expect(upstream).toHaveBeenCalledTimes(3);
		expect(jar.store.get('lk_imp')).toBe(scoped());
	});
});
