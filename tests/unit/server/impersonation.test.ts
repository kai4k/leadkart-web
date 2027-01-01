import type { Cookies } from '@sveltejs/kit';
/**
 * The impersonation token the BFF holds (ADR 0045; BFF_API_CHANGES 3, rows 35 / 58 / 66): which Bearer a call
 * carries while a session is held, and the `lk_imp` cookie that holds it (set from Go's create answer, read only
 * for the operator who opened it, cleared with the session).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateImpersonationSessionResponse } from '#lib/api/generated/contract/platform.ts';
import { fake } from '../../support/fake/vitest.ts';
import {
	bearerFor,
	holdImpersonation,
	readImpersonation,
	sendsOperatorScope
} from '#lib/server/impersonation.ts';
import { IMPERSONATION_COOKIE, clearAuthCookies, clearImpersonation } from '#lib/server/cookies.ts';
import { cookiesFrom } from '../../support/server-event-fakes.ts';

const prod = vi.hoisted(() => ({ on: false }));
vi.mock('#lib/server/config.ts', () => ({ isProd: () => prod.on }));
afterEach(() => {
	prod.on = false;
	vi.useRealTimers();
});

const OPERATOR = '00000000-0000-4000-8000-00000000a001';
const SESSION = '00000000-0000-4000-8000-00000000c001';
const seg = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims: Record<string, unknown>) => `${seg({ alg: 'none' })}.${seg(claims)}.sig`;
const access = (person = OPERATOR) =>
	jwt({ sub: person, tenant_id: 't-home', membership_id: 'm1', exp: 4_000_000_000 });
const scoped = (session = SESSION, operator = OPERATOR, extra: Record<string, unknown> = {}) =>
	jwt({
		sub: operator,
		tenant_id: 't-target',
		membership_id: 'synthetic',
		exp: 4_000_000_000,
		aud: ['leadkart-impersonation'],
		act: { sub: operator, session_id: session, reason: 'ticket 4412 support' },
		...extra
	});

type Call = { name: string; value?: string; opts: NonNullable<Parameters<Cookies['set']>[2]> };
function jar(existing: Record<string, string> = {}) {
	const store = new Map(Object.entries(existing));
	const sets: Call[] = [];
	const deletes: Call[] = [];
	return {
		store,
		sets,
		deletes,
		api: cookiesFrom({
			get: (n: string) => store.get(n),
			set: (n: string, v: string, opts: Parameters<Cookies['set']>[2]) => {
				sets.push({ name: n, value: v, opts: opts! });
				store.set(n, v);
			},
			delete: (n: string, opts: Parameters<Cookies['delete']>[1]) => {
				deletes.push({ name: n, opts: opts! });
				store.delete(n);
			}
		})
	};
}

/** Go's create answer (the generated record), its session and token pinned; `overrides` may break it on purpose. */
const answer = (overrides: Record<string, unknown> = {}) => ({
	...fake(CreateImpersonationSessionResponse, {
		session_id: SESSION,
		access_token: scoped(),
		expires_at_utc: new Date(Date.now() + 30 * 60_000).toISOString(),
		access_token_expires_at_utc: new Date(Date.now() + 30 * 60_000).toISOString()
	}),
	...overrides
});

describe('bearerFor: the one route table (exhaustive)', () => {
	it.each([
		// tenant plane: the session acts as the company
		['GET', 'v1/users', 'impersonation'],
		['POST', 'v1/users', 'impersonation'],
		['PATCH', 'v1/users/abc/profile', 'impersonation'],
		['GET', 'v1/roles', 'impersonation'],
		['POST', 'v1/crm/leads', 'impersonation'],
		['GET', 'v1/orders/orders', 'impersonation'],
		['GET', 'v1/home/summary', 'impersonation'],
		['GET', 'v1/tenants/3f2504e0-4f89-41d3-9a0c-0305e82c3301/profile', 'impersonation'],
		// the session's own reads: capabilities carries `impersonation` only under the scoped token
		['GET', 'v1/auth/me/capabilities', 'impersonation'],
		// Go refuses the session these; the web expects that answer (no saved look while impersonating)
		['GET', 'v1/auth/me/preferences', 'impersonation'],
		['PUT', 'v1/auth/me/preferences', 'impersonation'],
		// Go refuses the session these; the operator's token would act in the operator's home company on ids read from
		// the impersonated company's pages, so they go out as the company and Go says no
		['POST', 'v1/permission-requests', 'impersonation'],
		['POST', 'v1/permission-requests/r1/approve', 'impersonation'],
		['POST', 'v1/email-change-requests/r1/deny', 'impersonation'],
		['GET', 'v1/search', 'impersonation'],
		['POST', 'v1/tenants', 'impersonation'],
		['POST', 'v1/tenants/3f2504e0-4f89-41d3-9a0c-0305e82c3301/suspend', 'impersonation'],
		// the marketplace and the lead wallet are the tenant plane now (Go moved them out of /platform): the company's token,
		// the purchase too, so Go refuses it to a session instead of buying into the operator's home company
		['GET', 'v1/marketplace/leads', 'impersonation'],
		['GET', 'v1/marketplace/leads/l1', 'impersonation'],
		['POST', 'v1/marketplace/purchases', 'impersonation'],
		['POST', 'v1/marketplace/purchases/p1/retry', 'impersonation'],
		['GET', 'v1/lead-wallet', 'impersonation'],
		['GET', 'v1/lead-wallet/entries', 'impersonation'],
		// every platform path goes out as the operator, whatever it names
		['GET', 'v1/platform/anything', 'own'],
		['GET', 'v1/platform/lead-entitlements', 'own'],
		['PUT', 'v1/platform/lead-entitlements/t1', 'own'],
		['GET', 'v1/platform/tenants', 'own'],
		['GET', 'v1/platform/impersonation/sessions', 'own'],
		['POST', 'v1/platform/impersonation/sessions', 'own'],
		['DELETE', 'v1/platform/impersonation/sessions/s1', 'own'],
		['GET', 'v1/platform/persons', 'own'],
		['GET', 'v1/platform', 'own'],
		// the operator's own account, which Go refuses a session: the operator's token
		['POST', 'v1/auth/change-password', 'own'],
		['GET', 'v1/auth/sessions', 'own'],
		['DELETE', 'v1/auth/sessions', 'own'],
		['DELETE', 'v1/auth/sessions/fam-1', 'own'],
		['GET', 'v1/auth/me/activity', 'own'],
		// look-alikes are not those routes (the scoped token, Go decides)
		['GET', 'v1/platformx/tenants', 'impersonation'],
		['GET', 'v1/auth/sessions/fam-1/extra', 'impersonation'],
		['GET', 'v1/auth/change-password-policy', 'impersonation'],
		['GET', 'v1/users/platform/x', 'impersonation']
	] as const)('%s %s -> %s', (_method, path, expected) => {
		// the method is documentation: the decision is the route's alone
		expect(bearerFor(path)).toBe(expected);
		// goFetch's spelling: a leading slash, maybe a query string
		expect(bearerFor(`/${path}?a=1`)).toBe(expected);
	});
});

describe('sendsOperatorScope: the operator scope never rides the session calls', () => {
	it.each([
		// the sessions are the operator's, platform-wide: never under a company's X-Tenant-Id (Go would refuse an
		// identity write under a foreign scope, row 53), so a session opens from inside a scope too
		['v1/platform/impersonation/sessions', false],
		['/v1/platform/impersonation/sessions?x=1', false],
		['v1/platform/impersonation/sessions/s1', false],
		// everything else carries the scope as before
		['v1/platform/tenants', true],
		['v1/users', true],
		['/v1/users?status=active', true],
		['v1/platform/impersonation', true],
		['v1/platform/impersonation/sessionsx', true]
	] as const)('%s -> %s', (path, expected) => {
		expect(sendsOperatorScope(path)).toBe(expected);
	});
});

describe('holdImpersonation: the cookie written from the create answer', () => {
	it('stores the scoped token in an httpOnly, SameSite=Strict cookie on Path=/ for the session lifetime', () => {
		vi.useFakeTimers({ now: new Date('2026-12-11T10:00:00Z') });
		const c = jar({ lk_access: access() });
		const held = holdImpersonation(
			c.api,
			answer({
				expires_at_utc: '2026-12-11T10:30:00Z',
				access_token_expires_at_utc: '2026-12-11T10:30:00Z'
			})
		);
		expect(held).toBe(SESSION);
		expect(c.sets).toHaveLength(1);
		expect(c.sets[0]).toMatchObject({
			name: 'lk_imp',
			value: scoped(),
			opts: { path: '/', httpOnly: true, sameSite: 'strict', secure: false, maxAge: 1800 }
		});
	});

	it('prod: the __Host- name and Secure', () => {
		prod.on = true;
		const c = jar({ '__Host-lk_access': access() });
		expect(holdImpersonation(c.api, answer())).toBe(SESSION);
		expect(c.sets[0]).toMatchObject({ name: '__Host-lk_imp', opts: { secure: true, path: '/' } });
		expect(IMPERSONATION_COOKIE()).toBe('__Host-lk_imp');
	});

	it('the cookie never outlives the earlier of the two expiries', () => {
		vi.useFakeTimers({ now: new Date('2026-12-11T10:00:00Z') });
		const c = jar({ lk_access: access() });
		holdImpersonation(
			c.api,
			answer({
				expires_at_utc: '2026-12-11T10:30:00Z',
				access_token_expires_at_utc: '2026-12-11T10:10:00Z'
			})
		);
		expect(c.sets[0]?.opts.maxAge).toBe(600);
	});

	it.each([
		['no access token in the answer', { access_token: '' }],
		['a token that is not an impersonation token (no act claim)', { access_token: access() }],
		['a token of another session than the answer names', { access_token: scoped('other-session') }],
		['a token of another operator', { access_token: scoped(SESSION, 'someone-else') }],
		['an expiry in the past', { expires_at_utc: '2000-01-01T00:00:00Z' }],
		['an unreadable expiry', { access_token_expires_at_utc: 'soon' }],
		[
			'a token too large for a cookie',
			{ access_token: scoped(SESSION, OPERATOR, { pad: 'x'.repeat(4000) }) }
		]
	])('holds nothing for %s', (_label, overrides) => {
		const c = jar({ lk_access: access() });
		expect(holdImpersonation(c.api, answer(overrides))).toBeNull();
		expect(c.sets).toHaveLength(0);
	});

	it('holds nothing without a signed-in operator to bind it to', () => {
		const c = jar();
		expect(holdImpersonation(c.api, answer())).toBeNull();
		expect(c.sets).toHaveLength(0);
	});

	it('holds nothing for a body that is not the create answer', () => {
		const c = jar({ lk_access: access() });
		expect(holdImpersonation(c.api, null)).toBeNull();
		expect(holdImpersonation(c.api, ['x'])).toBeNull();
		expect(c.sets).toHaveLength(0);
	});

	it('a session that lasts longer than Go allows (240 minutes) is capped there', () => {
		vi.useFakeTimers({ now: new Date('2026-12-11T10:00:00Z') });
		const c = jar({ lk_access: access() });
		holdImpersonation(
			c.api,
			answer({
				expires_at_utc: '2026-12-12T10:00:00Z',
				access_token_expires_at_utc: '2026-12-12T10:00:00Z'
			})
		);
		expect(c.sets[0]?.opts.maxAge).toBe(4 * 3600);
	});
});

describe('readImpersonation: held only for the operator who opened it', () => {
	it('reads the token and its session id', () => {
		const c = jar({ lk_access: access(), lk_imp: scoped() });
		expect(readImpersonation(c.api)).toEqual({ sessionId: SESSION, token: scoped() });
	});

	it('none without the cookie', () => {
		expect(readImpersonation(jar({ lk_access: access() }).api)).toBeNull();
	});

	it('none without a signed-in operator (no access cookie)', () => {
		expect(readImpersonation(jar({ lk_imp: scoped() }).api)).toBeNull();
	});

	it('none when another person is signed in now (a token left behind is never theirs)', () => {
		const c = jar({ lk_access: access('another-person'), lk_imp: scoped() });
		expect(readImpersonation(c.api)).toBeNull();
	});

	it.each([
		['garbage', 'not-a-jwt'],
		['a plain access token', access()],
		['an act claim without a session', jwt({ sub: OPERATOR, act: { sub: OPERATOR } })]
	])('none for %s', (_label, value) => {
		expect(readImpersonation(jar({ lk_access: access(), lk_imp: value }).api)).toBeNull();
	});
});

describe('clearing', () => {
	it('clearImpersonation deletes the cookie on Path=/', () => {
		const c = jar({ lk_imp: scoped() });
		clearImpersonation(c.api);
		expect(c.deletes).toEqual([{ name: 'lk_imp', opts: { path: '/' } }]);
	});

	it('sign-out (clearAuthCookies) ends it with the session', () => {
		const c = jar({ lk_imp: scoped() });
		clearAuthCookies(c.api);
		expect(c.deletes).toContainEqual({ name: 'lk_imp', opts: { path: '/' } });
	});
});
