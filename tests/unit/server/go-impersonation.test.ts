/**
 * `goFetch` (server loads and form actions, the SSR first screen's capabilities) while an impersonation session is
 * held: the same route table as the proxy, never X-Tenant-Id beside the scoped token, and a Go 401 to the scoped
 * token drops it without a refresh and without a replay: the render starts over as the operator (303 to the same
 * URL) for a read, a write is answered 409 scope_changed. Parallel loads of one render could otherwise disagree about
 * who they are (one as the company, one replayed as the operator) under one banner. The helpers that end a session
 * at Go (best effort, the operator's token) live here too.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isRedirect } from '@sveltejs/kit';

const request = vi.hoisted(() => ({ url: new URL('http://app/settings/users?status=active') }));
vi.mock('$app/server', () => ({
	getRequestEvent: () => ({
		url: request.url,
		request: new Request(request.url),
		getClientAddress: () => '203.0.113.9'
	})
}));

import {
	endHeldImpersonation,
	endImpersonationSession,
	endSessionsJustOpened,
	goFetch
} from '#lib/server/go-fetch.ts';
import { setOperatorScope } from '#lib/server/scope.ts';
import { fakeImpersonationSession } from '../../support/fake/vitest.ts';
import { cookiesFrom } from '../../support/server-event-fakes.ts';

const OPERATOR = '00000000-0000-4000-8000-00000000a001';
const SESSION = '00000000-0000-4000-8000-00000000c001';
const TARGET = '00000000-0000-4000-8000-00000000e001';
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
		api: cookiesFrom({
			get: (n: string) => store.get(n),
			set: (n: string, v: string) => void store.set(n, v),
			delete: (n: string) => void store.delete(n)
		})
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

	// stale_token (with the Bearer challenge): the session is over at Go. Without a challenge (Go's 401 for an audience
	// or actor mismatch) it may still be live, so the BFF also ends it: it never drops a live session's token unended.
	const refusals = [
		['with the Bearer challenge (stale_token)', stale, false],
		[
			'without a challenge',
			() => Response.json({ error: 'unauthenticated' }, { status: 401 }),
			true
		]
	] as const;
	const END_URL = `/api/v1/platform/impersonation/sessions/${SESSION}`;
	const ended = () =>
		fetchFn.mock.calls.filter(
			([url, init]) => String(url).endsWith(END_URL) && (init as RequestInit).method === 'DELETE'
		);

	it.each(refusals)(
		'a 401 to the scoped token on a read, %s: the token goes, no refresh, no replay; the render starts over (303 here)',
		async (_label, refusal, ends) => {
			const c = jar({ lk_access: ACCESS, lk_refresh: 'r1', lk_imp: SCOPED });
			fetchFn.mockResolvedValueOnce(refusal());
			const thrown = await goFetch(c.api, '/v1/users').catch((err: unknown) => err);
			expect(isRedirect(thrown)).toBe(true);
			expect(thrown).toMatchObject({ status: 303, location: '/settings/users?status=active' });
			expect(urlOf(0)).toContain('/api/v1/users');
			expect(fetchFn).toHaveBeenCalledTimes(ends ? 2 : 1); // never replayed as the operator
			expect(ended()).toHaveLength(ends ? 1 : 0);
			if (ends) expect(headersOf(1).authorization).toBe(`Bearer ${ACCESS}`);
			expect(c.store.has('lk_imp')).toBe(false);
			expect(c.store.get('lk_refresh')).toBe('r1'); // nothing refreshed
		}
	);

	it.each(refusals)(
		'a 401 to the scoped token on a write, %s: the token goes, 409 scope_changed, never replayed as the operator',
		async (_label, refusal, ends) => {
			const c = jar({ lk_access: ACCESS, lk_refresh: 'r1', lk_imp: SCOPED });
			fetchFn.mockResolvedValueOnce(refusal());
			const resp = await goFetch(c.api, '/v1/users', { method: 'POST', body: '{}' });
			expect(resp.status).toBe(409);
			expect(await resp.json()).toMatchObject({ error: 'scope_changed' });
			expect(fetchFn).toHaveBeenCalledTimes(ends ? 2 : 1);
			expect(ended()).toHaveLength(ends ? 1 : 0);
			expect(c.store.has('lk_imp')).toBe(false);
			expect(c.store.get('lk_refresh')).toBe('r1');
		}
	);

	it.each([
		['the action alone', 'http://app/settings/users?/save', '/settings/users'],
		[
			'the action beside the page query',
			'http://app/settings/users?status=active&/save',
			'/settings/users?status=active'
		]
	])(
		'a read refused inside a form action starts the PAGE over, not the action URL (%s)',
		async (_label, actionUrl, location) => {
			const page = request.url;
			request.url = new URL(actionUrl);
			try {
				const c = jar({ lk_access: ACCESS, lk_imp: SCOPED });
				fetchFn.mockResolvedValueOnce(stale());
				const thrown = await goFetch(c.api, '/v1/users').catch((err: unknown) => err);
				expect(thrown).toMatchObject({ status: 303, location });
			} finally {
				request.url = page;
			}
		}
	);

	it(`asOperator: the BFF's own reads about the operator go out with the operator's token while a session is held`, async () => {
		const c = jar({ lk_access: ACCESS, lk_imp: SCOPED });
		await goFetch(c.api, '/v1/auth/me/capabilities', { scoped: false, asOperator: true });
		await goFetch(c.api, '/v1/tenants?slug=beta', {
			scoped: false,
			asOperator: true,
			method: 'HEAD'
		});
		expect(headersOf(0).authorization).toBe(`Bearer ${ACCESS}`);
		expect(headersOf(1).authorization).toBe(`Bearer ${ACCESS}`);
	});

	it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
		'asOperator is for reads only: a %s with it throws before anything reaches Go',
		async (method) => {
			const c = jar({ lk_access: ACCESS, lk_imp: SCOPED });
			await expect(
				goFetch(c.api, '/v1/users', { method, body: '{}', scoped: false, asOperator: true })
			).rejects.toThrow(/asOperator/);
			expect(fetchFn).not.toHaveBeenCalled();
		}
	);

	it('the session calls never carry the operator scope (opened, listed and ended the same from inside a scope)', async () => {
		const c = jar({ lk_access: ACCESS });
		setOperatorScope(
			c.api,
			{ id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301', slug: 'beta', display_name: 'Beta' },
			'Customer support request: ticket 4412'
		);
		await goFetch(c.api, '/v1/platform/impersonation/sessions');
		await goFetch(c.api, '/v1/platform/tenants');
		expect(headersOf(0)['x-tenant-id']).toBeUndefined();
		expect(headersOf(0)['x-tenant-scope-reason']).toBeUndefined();
		expect(headersOf(1)['x-tenant-id']).toBe('3f2504e0-4f89-41d3-9a0c-0305e82c3301');
	});
});

describe('ending a session at Go (best effort, the operator token)', () => {
	const END = `/api/v1/platform/impersonation/sessions/${SESSION}`;

	it('endHeldImpersonation: one DELETE of the held session as the operator, and the cookie goes', async () => {
		const c = jar({ lk_access: ACCESS, lk_imp: SCOPED });
		fetchFn.mockResolvedValueOnce(new Response(null, { status: 204 }));
		await endHeldImpersonation(c.api);
		expect(fetchFn).toHaveBeenCalledTimes(1);
		expect(urlOf()).toContain(END);
		expect((fetchFn.mock.calls[0]![1] as RequestInit).method).toBe('DELETE');
		expect(headersOf().authorization).toBe(`Bearer ${ACCESS}`);
		expect(c.store.has('lk_imp')).toBe(false);
	});

	it('endHeldImpersonation: nothing held, no call; Go down or refusing, the cookie still goes and nothing throws', async () => {
		const none = jar({ lk_access: ACCESS });
		await endHeldImpersonation(none.api);
		expect(fetchFn).not.toHaveBeenCalled();
		const down = jar({ lk_access: ACCESS, lk_imp: SCOPED });
		fetchFn.mockRejectedValueOnce(new TypeError('fetch failed'));
		await expect(endHeldImpersonation(down.api)).resolves.toBeUndefined();
		expect(down.store.has('lk_imp')).toBe(false);
		const refused = jar({ lk_access: ACCESS, lk_imp: SCOPED });
		fetchFn.mockResolvedValueOnce(Response.json({ error: 'forbidden' }, { status: 403 }));
		await expect(endHeldImpersonation(refused.api)).resolves.toBeUndefined();
		expect(refused.store.has('lk_imp')).toBe(false);
	});

	it('endImpersonationSession: the named session, as the operator even while a session is held, never beside the scope; failures are swallowed', async () => {
		const c = jar({ lk_access: ACCESS });
		setOperatorScope(
			c.api,
			{ id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301', slug: 'beta', display_name: 'Beta' },
			'Customer support request: ticket 4412'
		);
		c.store.set('lk_imp', SCOPED); // not the exclusive state, but proves the route answers the operator's token
		fetchFn.mockResolvedValueOnce(new Response(null, { status: 204 }));
		await endImpersonationSession(c.api, SESSION);
		expect(urlOf()).toContain(END);
		expect(headersOf().authorization).toBe(`Bearer ${ACCESS}`);
		expect(headersOf()['x-tenant-id']).toBeUndefined();
		fetchFn.mockRejectedValueOnce(new TypeError('fetch failed'));
		await expect(endImpersonationSession(c.api, SESSION)).resolves.toBeUndefined();
	});

	it('endSessionsJustOpened: after a create with no answer, the sessions this operator just opened on that company end', async () => {
		const c = jar({ lk_access: ACCESS });
		const since = Date.now();
		const listed = (id: string, over: Record<string, string>) =>
			fakeImpersonationSession(
				{
					session_id: id,
					operator_id: OPERATOR,
					target_tenant_id: TARGET,
					created_at: new Date(since + 1_000).toISOString(),
					...over
				},
				{ lenient: true }
			);
		fetchFn
			.mockResolvedValueOnce(
				Response.json({
					sessions: [
						listed('s-new', {}),
						listed('s-other-company', { target_tenant_id: '00000000-0000-4000-8000-00000000e002' }),
						listed('s-older', { created_at: new Date(since - 5 * 60_000).toISOString() }),
						listed('s-other-operator', { operator_id: '00000000-0000-4000-8000-00000000a002' })
					]
				})
			)
			.mockResolvedValue(new Response(null, { status: 204 }));
		await endSessionsJustOpened(c.api, JSON.stringify({ target_tenant_id: TARGET }), since);
		expect(urlOf(0)).toContain('/api/v1/platform/impersonation/sessions');
		expect(headersOf(0).authorization).toBe(`Bearer ${ACCESS}`);
		expect(fetchFn).toHaveBeenCalledTimes(2);
		expect(urlOf(1)).toContain('/api/v1/platform/impersonation/sessions/s-new');
	});

	it('endSessionsJustOpened: an unreadable request or list ends nothing and throws nothing', async () => {
		const c = jar({ lk_access: ACCESS });
		await endSessionsJustOpened(c.api, 'not json', Date.now());
		expect(fetchFn).not.toHaveBeenCalled();
		fetchFn.mockResolvedValueOnce(Response.json({ nope: true }));
		await endSessionsJustOpened(c.api, JSON.stringify({ target_tenant_id: 't' }), Date.now());
		fetchFn.mockRejectedValueOnce(new TypeError('fetch failed'));
		await expect(
			endSessionsJustOpened(c.api, JSON.stringify({ target_tenant_id: 't' }), Date.now())
		).resolves.toBeUndefined();
		expect(fetchFn).toHaveBeenCalledTimes(2);
	});
});
