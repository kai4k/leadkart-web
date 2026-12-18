/**
 * The known browser (gap audit F7; leadkart-go docs/BFF_API_CHANGES.md 5ap): Go's `device_token` of a full sign-in is
 * kept in an httpOnly cookie per email and sent back as `X-Device-Token`, so a stranger's wrong passwords never lock
 * the owner's browser. Cookie names `__Host-lk_device_<h>` / `lk_device_<h>`, h = the first 16 hex of SHA-256 of the
 * lowercased email; the token never reaches browser JavaScript, a log line or a URL.
 */
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { actions as signinActions } from '../../../src/routes/(auth)/signin/+page.server.ts';
import { actions as chooseActions } from '../../../src/routes/(auth)/choose-company/+page.server.ts';
import { POST as proxyPost } from '../../../src/routes/api/[...path]/+server.ts';
import { LoginResponse } from '#lib/api/generated/contract/auth.ts';
import { clearAuthCookies } from '#lib/server/cookies.ts';
import { deviceCookieName, deviceHashOf, deviceHeaders } from '#lib/server/device.ts';
import { log } from '#lib/server/log.ts';
import { readOperatorScope, scopeFingerprint } from '#lib/server/scope.ts';
import { SCOPE_CONTEXT_HEADER } from '#lib/api/scope-header.ts';
import { fake } from '../../support/fake/vitest.ts';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const hashOf = (email: string) =>
	createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 16);
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json', ...headers }
	});
const goError = (status: number, error: string, extra: Record<string, unknown> = {}) =>
	json(status, { type: 'x', title: 't', status, error, ...extra });

type SetCall = [string, string, Record<string, unknown>];
function jar(values: Record<string, string> = {}) {
	const store = new Map(Object.entries(values));
	return {
		store,
		get: (n: string) => store.get(n),
		set: vi.fn((n: string, v: string, _o: Record<string, unknown>) => void store.set(n, v)),
		delete: vi.fn((n: string, _o?: Record<string, unknown>) => void store.delete(n)),
		getAll: () => [],
		serialize: () => ''
	};
}
const setOf = (cookies: ReturnType<typeof jar>, name: string) =>
	(cookies.set.mock.calls as SetCall[]).find(([n]) => n === name);
const stubFetch = (impl: (url: string, init: RequestInit) => Promise<Response>) => {
	const fn = vi.fn(impl);
	vi.stubGlobal('fetch', fn);
	return fn;
};
const headerOf = (fn: ReturnType<typeof stubFetch>, n = 0) =>
	new Headers(fn.mock.calls[n][1].headers).get('x-device-token');
const thrown = async (p: Promise<unknown>) => {
	try {
		await p;
	} catch (e) {
		return e as { status: number; location?: string };
	}
	throw new Error('expected a redirect');
};

const EMAIL = 'Owner@Acme.example';
const H = hashOf(EMAIL);
const NAME = `lk_device_${H}`;
const session = (extra: Record<string, unknown> = {}) =>
	fake(LoginResponse, {
		access_token: 'acc-new',
		refresh_token: 'ref-new',
		must_change_password: false,
		...extra
	});
const signin = (cookies: ReturnType<typeof jar>, email = EMAIL) =>
	(signinActions.default as (e: never) => Promise<unknown>)({
		request: new Request('http://x/signin', {
			method: 'POST',
			body: new URLSearchParams({ email, password: 'Sup3r.Secret!' })
		}),
		cookies,
		url: new URL('http://x/signin')
	} as never);

describe('the device cookie name and header', () => {
	it('is keyed by the first 16 hex of SHA-256 of the lowercased email (dev and test: no __Host- prefix)', () => {
		expect(deviceHashOf('  Owner@Acme.example ')).toBe(H);
		expect(deviceHashOf('OWNER@acme.EXAMPLE')).toBe(H);
		expect(deviceCookieName(H)).toBe(NAME);
	});

	it('sends the header only when that email has a cookie', () => {
		expect(deviceHeaders(jar() as never, H)).toEqual({});
		expect(deviceHeaders(jar({ [NAME]: 'tok' }) as never, H)).toEqual({ 'x-device-token': 'tok' });
		expect(deviceHeaders(jar({ [NAME]: 'tok' }) as never, hashOf('other@x.co'))).toEqual({});
		expect(deviceHeaders(jar({ [NAME]: 'tok' }) as never, undefined)).toEqual({});
	});
});

describe('sign-in: store and send', () => {
	it('stores device_token in an httpOnly per-email cookie (Lax, Path=/, 180 days)', async () => {
		stubFetch(() => Promise.resolve(json(200, session({ device_token: 'dev-1' }))));
		const cookies = jar();
		const r = await thrown(signin(cookies));
		expect(r.status).toBe(303);
		const set = setOf(cookies, NAME);
		expect(set?.[1]).toBe('dev-1');
		expect(set?.[2]).toMatchObject({
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: 180 * 24 * 3600
		});
	});

	it('a renewal overwrites the cookie', async () => {
		stubFetch(() => Promise.resolve(json(200, session({ device_token: 'dev-2' }))));
		const cookies = jar({ [NAME]: 'dev-1' });
		await thrown(signin(cookies));
		expect(cookies.store.get(NAME)).toBe('dev-2');
	});

	it('an answer without device_token leaves the cookie as it was', async () => {
		stubFetch(() => Promise.resolve(json(200, session({ device_token: undefined }))));
		const cookies = jar({ [NAME]: 'dev-1' });
		await thrown(signin(cookies));
		expect(setOf(cookies, NAME)).toBeUndefined();
		expect(cookies.store.get(NAME)).toBe('dev-1');
	});

	it('sends X-Device-Token from the cookie of the form email, and none for another email', async () => {
		const f = stubFetch(() => Promise.resolve(goError(401, 'invalid_credentials')));
		await signin(jar({ [NAME]: 'dev-1' }));
		expect(headerOf(f)).toBe('dev-1');
		await signin(jar({ [NAME]: 'dev-1' }), 'someone.else@acme.example');
		expect(headerOf(f, 1)).toBeNull();
		await signin(jar());
		expect(headerOf(f, 2)).toBeNull();
	});

	it('records which email the session is for, never the email itself', async () => {
		stubFetch(() => Promise.resolve(json(200, session({ device_token: 'dev-1' }))));
		const cookies = jar();
		await thrown(signin(cookies));
		expect(setOf(cookies, 'lk_device_ref')?.[1]).toBe(H);
		expect(JSON.stringify(cookies.set.mock.calls)).not.toContain('Acme');
	});

	it('a 423 says the browser, not the account', async () => {
		stubFetch(() => Promise.resolve(goError(423, 'account_locked', {}) as Response));
		const r = (await signin(jar())) as { data: { formErrorKey: string } };
		expect(r.data.formErrorKey).toBe('auth.errors.accountLocked');
		const en = (await import('#lib/i18n/locales/en.json')).default as {
			auth: { errors: { accountLocked: string } };
		};
		const text = en.auth.errors.accountLocked;
		expect(text).toContain('Too many wrong passwords for this address from this browser.');
		expect(text).toContain("ask your company's admin to reset your password");
		expect(text.toLowerCase()).not.toContain('account locked');
		expect(text.toLowerCase()).not.toContain('your account is locked');
	});
});

describe('sign-out never clears the browser identity', () => {
	it('clearAuthCookies leaves the device cookie alone', () => {
		const cookies = jar({ [NAME]: 'dev-1', lk_access: 'a', lk_refresh: 'r' });
		clearAuthCookies(cookies as never);
		expect(cookies.delete.mock.calls.map(([n]) => n)).not.toContain(NAME);
		expect(cookies.store.get(NAME)).toBe('dev-1');
	});
});

describe('the company choice carries the email of the password step', () => {
	it('parks the email hash with the choice token, and sends that cookie on the choice', async () => {
		const f = stubFetch((url) =>
			Promise.resolve(
				url.endsWith('/v1/auth/login')
					? goError(403, 'company_choice_required', {
							company_choice_token: 'choice-tok',
							expires_at: new Date(Date.now() + 300_000).toISOString()
						})
					: json(200, session({ device_token: 'dev-9' }))
			)
		);
		const parked = jar({ [NAME]: 'dev-1' });
		const r = await thrown(signin(parked));
		expect(r.location).toBe('/choose-company');
		expect(headerOf(f)).toBe('dev-1');
		expect(setOf(parked, 'lk_company_choice_ref')?.[1]).toBe(H);

		// the picker, another tab having signed in as another email meanwhile: this email's cookie still rides
		const cookies = jar({
			lk_company_choice: 'choice-tok',
			lk_company_choice_ref: H,
			[NAME]: 'dev-1',
			[`lk_device_${hashOf('b@x.co')}`]: 'dev-b'
		});
		const choose = await thrown(
			(chooseActions.default as (e: never) => Promise<unknown>)({
				cookies,
				request: new Request('http://x/choose-company', {
					method: 'POST',
					body: new URLSearchParams({ membership_id: '00000000-0000-4000-8000-00000000000a' })
				}),
				url: new URL('http://x/choose-company'),
				locals: {}
			} as never)
		);
		expect(choose.status).toBe(303);
		expect(headerOf(f, 1)).toBe('dev-1');
		expect(cookies.store.get(NAME)).toBe('dev-9');
		expect(cookies.store.get('lk_device_ref')).toBe(H);
	});

	it('a company switch from a session sends no device header and keeps the session email', async () => {
		const f = stubFetch(() => Promise.resolve(json(200, session())));
		const cookies = jar({
			lk_access: 'acc-old',
			lk_refresh: 'ref-old',
			lk_csrf: 'c',
			lk_device_ref: H,
			[NAME]: 'dev-1'
		});
		await thrown(
			(chooseActions.default as (e: never) => Promise<unknown>)({
				cookies,
				request: new Request('http://x/choose-company', {
					method: 'POST',
					body: new URLSearchParams({ membership_id: '00000000-0000-4000-8000-00000000000b' })
				}),
				url: new URL('http://x/choose-company'),
				locals: {}
			} as never)
		);
		expect(headerOf(f)).toBeNull();
		expect(cookies.store.get('lk_device_ref')).toBe(H);
		expect(cookies.store.get(NAME)).toBe('dev-1');
	});
});

describe('the proxy', () => {
	const seg = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
	const ACCESS = `${seg({ alg: 'none' })}.${seg({ sub: '00000000-0000-4000-8000-00000000a001', tenant_id: 't', membership_id: 'm', exp: 4_000_000_000 })}.sig`;
	function call(path: string, extra: Record<string, string>, sent: Record<string, string> = {}) {
		const cookies = jar({
			lk_access: ACCESS,
			lk_refresh: 'r',
			lk_csrf: 'csrf-1',
			...extra
		});
		const upstream = stubFetch(() => Promise.resolve(Response.json({ ok: true })));
		const headers = new Headers({
			[SCOPE_CONTEXT_HEADER]: scopeFingerprint(
				readOperatorScope(cookies as never),
				cookies as never
			),
			'x-csrf-token': 'csrf-1',
			'content-type': 'application/json',
			...sent
		});
		return proxyPost({
			request: new Request(`http://app/api/${path}`, { method: 'POST', headers, body: '{}' }),
			params: { path },
			cookies,
			locals: {},
			getClientAddress: () => '203.0.113.9'
		} as never).then(() => upstream);
	}

	it.each([
		'v1/auth/step-up',
		'v1/auth/me/mfa/enrolment',
		'v1/auth/me/mfa/enrolment/confirmation',
		'v1/auth/me/mfa/recovery-codes'
	])('%s carries the session email’s device cookie', async (path) => {
		const upstream = await call(path, { lk_device_ref: H, [NAME]: 'dev-1' });
		expect(headerOf(upstream)).toBe('dev-1');
	});

	it('drops a browser-sent X-Device-Token, on a device route and on any other', async () => {
		let upstream = await call('v1/auth/step-up', {}, { 'x-device-token': 'forged' });
		expect(headerOf(upstream)).toBeNull();
		upstream = await call(
			'v1/leads',
			{ lk_device_ref: H, [NAME]: 'dev-1' },
			{ 'x-device-token': 'forged' }
		);
		expect(headerOf(upstream)).toBeNull();
	});

	it('does not send another email’s cookie for the session', async () => {
		const other = hashOf('other@x.co');
		const upstream = await call('v1/auth/step-up', {
			lk_device_ref: H,
			[`lk_device_${other}`]: 'dev-o'
		});
		expect(headerOf(upstream)).toBeNull();
	});
});

describe('secrets never leave in a log line', () => {
	it('redacts device_token, X-Device-Token and the device cookie', () => {
		const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
		log('warn', `x-device-token: abc.def-123 {"device_token":"zzz-secret"} ${NAME}=cookie-secret`);
		const line = String(write.mock.calls[0]![0]);
		expect(line).not.toContain('abc.def-123');
		expect(line).not.toContain('zzz-secret');
		expect(line).not.toContain('cookie-secret');
	});
});
