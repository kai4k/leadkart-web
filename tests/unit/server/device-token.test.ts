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
import { POST as stepUpPost } from '../../../src/routes/api/auth/step-up/+server.ts';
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

/** A token in Go's one spelling (device_token.go): v1.<22>.<issued at>.<43>, base64url. */
const tok = (c: string) => `v1.${'A'.repeat(21)}${c}.1766000000.${'B'.repeat(42)}${c}`;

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
		expect(deviceHeaders(jar({ [NAME]: tok('t') }) as never, H)).toEqual({
			'x-device-token': tok('t')
		});
		expect(deviceHeaders(jar({ [NAME]: tok('t') }) as never, hashOf('other@x.co'))).toEqual({});
		expect(deviceHeaders(jar({ [NAME]: tok('t') }) as never, undefined)).toEqual({});
	});
});

describe('sign-in: store and send', () => {
	it('stores device_token in an httpOnly per-email cookie (Lax, Path=/, 180 days)', async () => {
		stubFetch(() => Promise.resolve(json(200, session({ device_token: tok('1') }))));
		const cookies = jar();
		const r = await thrown(signin(cookies));
		expect(r.status).toBe(303);
		const set = setOf(cookies, NAME);
		expect(set?.[1]).toBe(tok('1'));
		expect(set?.[2]).toMatchObject({
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: 180 * 24 * 3600
		});
	});

	it('a renewal overwrites the cookie', async () => {
		stubFetch(() => Promise.resolve(json(200, session({ device_token: tok('2') }))));
		const cookies = jar({ [NAME]: tok('1') });
		await thrown(signin(cookies));
		expect(cookies.store.get(NAME)).toBe(tok('2'));
	});

	it('an answer without device_token leaves the cookie as it was', async () => {
		stubFetch(() => Promise.resolve(json(200, session({ device_token: undefined }))));
		const cookies = jar({ [NAME]: tok('1') });
		await thrown(signin(cookies));
		expect(setOf(cookies, NAME)).toBeUndefined();
		expect(cookies.store.get(NAME)).toBe(tok('1'));
	});

	it('sends X-Device-Token from the cookie of the form email, and none for another email', async () => {
		const f = stubFetch(() => Promise.resolve(goError(401, 'invalid_credentials')));
		await signin(jar({ [NAME]: tok('1') }));
		expect(headerOf(f)).toBe(tok('1'));
		await signin(jar({ [NAME]: tok('1') }), 'someone.else@acme.example');
		expect(headerOf(f, 1)).toBeNull();
		await signin(jar());
		expect(headerOf(f, 2)).toBeNull();
	});

	it('records which email the session is for, never the email itself', async () => {
		stubFetch(() => Promise.resolve(json(200, session({ device_token: tok('1') }))));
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
		const cookies = jar({ [NAME]: tok('1'), lk_access: 'a', lk_refresh: 'r' });
		clearAuthCookies(cookies as never);
		expect(cookies.delete.mock.calls.map(([n]) => n)).not.toContain(NAME);
		expect(cookies.store.get(NAME)).toBe(tok('1'));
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
					: json(200, session({ device_token: tok('9') }))
			)
		);
		const parked = jar({ [NAME]: tok('1') });
		const r = await thrown(signin(parked));
		expect(r.location).toBe('/choose-company');
		expect(headerOf(f)).toBe(tok('1'));
		expect(setOf(parked, 'lk_company_choice_ref')?.[1]).toMatch(new RegExp(`^${H}\\.`));

		// the picker, another tab having signed in as another email meanwhile: this email's cookie still rides
		const cookies = jar({
			lk_company_choice: 'choice-tok',
			lk_company_choice_ref: parked.store.get('lk_company_choice_ref')!,
			[NAME]: tok('1'),
			[`lk_device_${hashOf('b@x.co')}`]: tok('b')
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
		expect(headerOf(f, 1)).toBe(tok('1'));
		expect(cookies.store.get(NAME)).toBe(tok('9'));
		expect(cookies.store.get('lk_device_ref')).toBe(H);
	});

	it('a company switch from a session sends no device header and keeps the session email', async () => {
		const f = stubFetch(() => Promise.resolve(json(200, session())));
		const cookies = jar({
			lk_access: 'acc-old',
			lk_refresh: 'ref-old',
			lk_csrf: 'c',
			lk_device_ref: H,
			[NAME]: tok('1')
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
		expect(cookies.store.get(NAME)).toBe(tok('1'));
	});
});

/** The BFF's step-up route (the proxy refuses v1/auth/step-up: it answers a token). */
const stepUpAs = (cookies: ReturnType<typeof jar>, sent: Record<string, string> = {}) => {
	const upstream = stubFetch(() => Promise.resolve(json(200, { access_token: 'acc-new' })));
	return stepUpPost({
		request: new Request('http://app/api/auth/step-up', {
			method: 'POST',
			headers: { 'x-csrf-token': 'csrf-1', 'content-type': 'application/json', ...sent },
			body: JSON.stringify({ code: '123456' })
		}),
		cookies,
		locals: {}
	} as never).then((res) => ({ res, upstream }));
};
const signedIn = (access: string, extra: Record<string, string>) =>
	jar({ lk_access: access, lk_refresh: 'r', lk_csrf: 'csrf-1', ...extra });

describe('the step-up route', () => {
	it('carries the session email’s device cookie', async () => {
		const { res, upstream } = await stepUpAs(signedIn('a', { lk_device_ref: H, [NAME]: tok('1') }));
		expect(res.status).toBe(204);
		expect(headerOf(upstream)).toBe(tok('1'));
	});

	it('drops a browser-sent X-Device-Token', async () => {
		const { upstream } = await stepUpAs(signedIn('a', {}), { 'x-device-token': 'forged' });
		expect(headerOf(upstream)).toBeNull();
	});

	it('does not send another email’s cookie for the session', async () => {
		const other = hashOf('other@x.co');
		const { upstream } = await stepUpAs(
			signedIn('a', { lk_device_ref: H, [`lk_device_${other}`]: tok('o') })
		);
		expect(headerOf(upstream)).toBeNull();
	});

	it('answers normally (not 500) when the cookie is junk, and sends none', async () => {
		const { res, upstream } = await stepUpAs(signedIn('a', { lk_device_ref: H, [NAME]: 'a\nb' }));
		expect(res.status).toBe(204);
		expect(headerOf(upstream)).toBeNull();
	});

	it('acts as the person’s own session while impersonating, never as the impersonated one', async () => {
		const { upstream } = await stepUpAs(
			signedIn('own-token', { lk_imp: 'imp-token', lk_device_ref: H, [NAME]: tok('1') })
		);
		expect(new Headers(upstream.mock.calls[0][1].headers).get('authorization')).toBe(
			'Bearer own-token'
		);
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

	it('refuses v1/auth/step-up: only the step-up route calls it', async () => {
		const upstream = await call('v1/auth/step-up', { lk_device_ref: H, [NAME]: tok('1') });
		expect(upstream).not.toHaveBeenCalled();
	});

	it.each([
		'v1/auth/me/mfa/enrolment',
		'v1/auth/me/mfa/enrolment/confirmation',
		'v1/auth/me/mfa/recovery-codes'
	])('%s carries the session email’s device cookie', async (path) => {
		const upstream = await call(path, { lk_device_ref: H, [NAME]: tok('1') });
		expect(headerOf(upstream)).toBe(tok('1'));
	});

	it('drops a browser-sent X-Device-Token, on a device route and on any other', async () => {
		let upstream = await call('v1/auth/me/mfa/recovery-codes', {}, { 'x-device-token': 'forged' });
		expect(headerOf(upstream)).toBeNull();
		upstream = await call(
			'v1/leads',
			{ lk_device_ref: H, [NAME]: tok('1') },
			{ 'x-device-token': 'forged' }
		);
		expect(headerOf(upstream)).toBeNull();
	});

	it('does not send another email’s cookie for the session', async () => {
		const other = hashOf('other@x.co');
		const upstream = await call('v1/auth/me/mfa/recovery-codes', {
			lk_device_ref: H,
			[`lk_device_${other}`]: tok('o')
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

// ── fix wave 1 ──────────────────────────────────────────────────────────────────────────────────────────────

describe('I-2: the session ref lives as long as the device cookie', () => {
	const DAY = 24 * 3600 * 1000;
	/** A jar that honours Max-Age against the (fake) clock, so a cookie really lapses. */
	function clockJar(values: Record<string, string>) {
		const j = jar(values);
		const expires = new Map<string, number>();
		const inner = j.get;
		j.set.mockImplementation((n: string, v: string, o: Record<string, unknown>) => {
			j.store.set(n, v);
			if (typeof o.maxAge === 'number') expires.set(n, Date.now() + o.maxAge * 1000);
		});
		j.get = (n: string) => ((expires.get(n) ?? Infinity) <= Date.now() ? undefined : inner(n));
		return j;
	}

	it('survives a company switch on day 15 of a session, so step-up still finds the device cookie', async () => {
		vi.useFakeTimers({ now: new Date('2026-12-01T00:00:00Z') });
		try {
			stubFetch(() => Promise.resolve(json(200, session({ device_token: tok('1') }))));
			const cookies = clockJar({});
			await thrown(signin(cookies));
			vi.setSystemTime(Date.now() + 13 * DAY);
			stubFetch(() => Promise.resolve(json(200, session())));
			await thrown(
				(chooseActions.default as (e: never) => Promise<unknown>)({
					cookies: Object.assign(cookies, {
						store: cookies.store.set('lk_access', 'a').set('lk_refresh', 'r').set('lk_csrf', 'c')
					}),
					request: new Request('http://x/choose-company', {
						method: 'POST',
						body: new URLSearchParams({ membership_id: '00000000-0000-4000-8000-00000000000b' })
					}),
					url: new URL('http://x/choose-company'),
					locals: {}
				} as never)
			);
			vi.setSystemTime(Date.now() + 2 * DAY); // day 15: past the old 14-day life
			expect(cookies.get('lk_device_ref')).toBe(H);
			expect(deviceHeaders(cookies as never, cookies.get('lk_device_ref'))).toEqual({
				'x-device-token': tok('1')
			});
		} finally {
			vi.useRealTimers();
		}
	});

	it('a refresh renews the ref with the session cookies, and a refresh without a ref writes none', async () => {
		const { refreshSession } = await import('#lib/server/auth-refresh.ts');
		const ok = () =>
			Promise.resolve(
				json(200, { access_token: 'a2', refresh_token: 'r2', must_change_password: false })
			);
		let cookies = jar({ lk_refresh: 'rt-ref-1', lk_csrf: 'c', lk_device_ref: H });
		expect((await refreshSession(cookies as never, vi.fn(ok) as never)).ok).toBe(true);
		expect(setOf(cookies, 'lk_device_ref')?.[1]).toBe(H);
		expect(setOf(cookies, 'lk_device_ref')?.[2]).toMatchObject({ maxAge: 180 * 24 * 3600 });
		cookies = jar({ lk_refresh: 'rt-ref-2', lk_csrf: 'c' });
		await refreshSession(cookies as never, vi.fn(ok) as never);
		expect(setOf(cookies, 'lk_device_ref')).toBeUndefined();
	});

	it('is set for a sign-in whose answer carries no device_token (ref without a token)', async () => {
		stubFetch(() => Promise.resolve(json(200, session({ device_token: undefined }))));
		const cookies = jar();
		await thrown(signin(cookies));
		expect(setOf(cookies, 'lk_device_ref')?.[1]).toBe(H);
		expect(setOf(cookies, 'lk_device_ref')?.[2]).toMatchObject({ maxAge: 180 * 24 * 3600 });
		expect(setOf(cookies, NAME)).toBeUndefined();
	});
});

describe('M-1: the login-MFA token routes are not reachable through the proxy', () => {
	it.each([
		'v1/auth/login/mfa',
		'v1/auth/login/mfa/enrolment',
		'v1/auth/login/mfa/enrolment/confirmation'
	])('%s answers 404 and never reaches Go', async (path) => {
		const seg2 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
		const access = `${seg2({ alg: 'none' })}.${seg2({ sub: 'p', tenant_id: 't', membership_id: 'm', exp: 4_000_000_000 })}.sig`;
		const cookies = jar({ lk_access: access, lk_refresh: 'r', lk_csrf: 'csrf-1' });
		const upstream = stubFetch(() => Promise.resolve(Response.json({})));
		const res = await proxyPost({
			request: new Request(`http://app/api/${path}`, {
				method: 'POST',
				headers: {
					'x-csrf-token': 'csrf-1',
					'content-type': 'application/json',
					[SCOPE_CONTEXT_HEADER]: scopeFingerprint(
						readOperatorScope(cookies as never),
						cookies as never
					)
				},
				body: '{}'
			}),
			params: { path },
			cookies,
			locals: {},
			getClientAddress: () => '203.0.113.9'
		} as never);
		expect(res.status).toBe(404);
		expect(upstream).not.toHaveBeenCalled();
	});
});

describe('M-2: the company-choice email is bound to its choice token', () => {
	const choose = (cookies: ReturnType<typeof jar>) =>
		(chooseActions.default as (e: never) => Promise<unknown>)({
			cookies,
			request: new Request('http://x/choose-company', {
				method: 'POST',
				body: new URLSearchParams({ membership_id: '00000000-0000-4000-8000-00000000000a' })
			}),
			url: new URL('http://x/choose-company'),
			locals: {}
		} as never);

	async function parkedFor(token: string) {
		stubFetch(() =>
			Promise.resolve(
				goError(403, 'company_choice_required', {
					company_choice_token: token,
					expires_at: new Date(Date.now() + 300_000).toISOString()
				})
			)
		);
		const cookies = jar();
		await thrown(signin(cookies));
		return cookies.store.get('lk_company_choice_ref')!;
	}

	it('a planted hash for another email is ignored: no header, no device cookie, no ref', async () => {
		const f = stubFetch(() => Promise.resolve(json(200, session({ device_token: tok('9') }))));
		const planted = jar({
			lk_company_choice: 'choice-tok',
			lk_company_choice_ref: hashOf('b@x.co'),
			[`lk_device_${hashOf('b@x.co')}`]: tok('b')
		});
		await thrown(choose(planted));
		expect(headerOf(f)).toBeNull();
		expect(planted.store.get(`lk_device_${hashOf('b@x.co')}`)).toBe(tok('b'));
		expect(
			[...planted.store.keys()].some(
				(k) => k.startsWith('lk_device_') && k !== `lk_device_${hashOf('b@x.co')}`
			)
		).toBe(false);
	});

	it('a ref minted for another choice token is ignored', async () => {
		const ref = await parkedFor('choice-A');
		const f = stubFetch(() => Promise.resolve(json(200, session({ device_token: tok('9') }))));
		const cookies = jar({
			lk_company_choice: 'choice-B',
			lk_company_choice_ref: ref,
			[NAME]: tok('1')
		});
		await thrown(choose(cookies));
		expect(headerOf(f)).toBeNull();
		expect(cookies.store.get(NAME)).toBe(tok('1'));
		expect(cookies.store.get('lk_device_ref')).toBeUndefined();
	});

	it('the ref minted for this very token works', async () => {
		const ref = await parkedFor('choice-A');
		const f = stubFetch(() => Promise.resolve(json(200, session({ device_token: tok('9') }))));
		const cookies = jar({
			lk_company_choice: 'choice-A',
			lk_company_choice_ref: ref,
			[NAME]: tok('1')
		});
		await thrown(choose(cookies));
		expect(headerOf(f)).toBe(tok('1'));
		expect(cookies.store.get(NAME)).toBe(tok('9'));
	});
});

describe('M-3: only a token in Go’s spelling becomes a header', () => {
	it.each([
		['a CR/LF split', `${tok('1')}\r\nx-evil: 1`],
		['a bare LF', `a\nb`],
		['a short value', 'dev-1'],
		['too long', `${tok('1')}${'A'.repeat(200)}`],
		['a wrong version', tok('1').replace('v1.', 'v2.')],
		['a leading-zero issue time', tok('1').replace('.1766000000.', '.0766000000.')],
		['empty', '']
	])('%s: no header, no throw', (_n, value) => {
		expect(deviceHeaders(jar({ [NAME]: value }) as never, H)).toEqual({});
	});

	it('the proxy answers normally (not 500) when the cookie is junk, and sends none', async () => {
		const seg2 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
		const access = `${seg2({ alg: 'none' })}.${seg2({ sub: 'p', tenant_id: 't', membership_id: 'm', exp: 4_000_000_000 })}.sig`;
		const cookies = jar({
			lk_access: access,
			lk_refresh: 'r',
			lk_csrf: 'csrf-1',
			lk_device_ref: H,
			[NAME]: 'a\nb'
		});
		const upstream = stubFetch(() => Promise.resolve(Response.json({ ok: true })));
		const res = await proxyPost({
			request: new Request('http://app/api/v1/auth/me/mfa/recovery-codes', {
				method: 'POST',
				headers: {
					'x-csrf-token': 'csrf-1',
					'content-type': 'application/json',
					[SCOPE_CONTEXT_HEADER]: scopeFingerprint(
						readOperatorScope(cookies as never),
						cookies as never
					)
				},
				body: '{}'
			}),
			params: { path: 'v1/auth/me/mfa/recovery-codes' },
			cookies,
			locals: {},
			getClientAddress: () => '203.0.113.9'
		} as never);
		expect(res.status).toBe(200);
		expect(headerOf(upstream)).toBeNull();
	});
});

describe('M-4: the email canonicalisation is Go’s (email.New: trim, net/mail, lowercase)', () => {
	// vectors shared with leadkart-go internal/common/email/email_test.go (valid + normalise) and the cases the web
	// form lets through to Go (the lookup field has no format check): angle-bracket spelling, Unicode case mapping
	it.each([
		['alice@example.com', 'alice@example.com'],
		['Alice@Example.COM', 'alice@example.com'],
		['  user.name+tag@example.co.in  ', 'user.name+tag@example.co.in'],
		['<Owner@Acme.example>', 'owner@acme.example'],
		['Owner<Owner@Acme.example>', 'owner@acme.example'],
		// Go's unicode.ToLower maps per rune: Σ -> σ (never the word-final ς), İ -> i
		['ΟΔΥΣΣΕΑΣ@example.gr', 'οδυσσεασ@example.gr'.replace('ασ', 'ασ')],
		['İ@example.tr', 'i@example.tr'],
		// Go's TrimSpace (unicode.IsSpace) strips U+0085 and keeps U+FEFF; JS trim does the opposite
		['\u0085Owner@Acme.example\u0085', 'owner@acme.example'],
		['\u00a0\u2003Owner@Acme.example\u3000', 'owner@acme.example'],
		['\uFEFFowner@acme.example', '\uFEFFowner@acme.example']
	])('%s hashes as %s', (raw, canonical) => {
		expect(deviceHashOf(raw)).toBe(hashOf(canonical));
	});
});

describe('M-6: no device header while impersonating', () => {
	it('a code route as the impersonated person never carries the operator’s device token', async () => {
		const seg2 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
		const jwt = (c: Record<string, unknown>) => `${seg2({ alg: 'none' })}.${seg2(c)}.sig`;
		const op = '00000000-0000-4000-8000-00000000a001';
		const imp = jwt({
			sub: op,
			tenant_id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
			membership_id: 'synthetic',
			exp: 4_000_000_000,
			aud: ['leadkart-impersonation'],
			act: {
				sub: op,
				session_id: '00000000-0000-4000-8000-00000000c001',
				reason: 'ticket 4412 support'
			}
		});
		const cookies = jar({
			lk_access: jwt({ sub: op, tenant_id: 't', membership_id: 'm', exp: 4_000_000_000 }),
			lk_refresh: 'r',
			lk_csrf: 'csrf-1',
			lk_imp: imp,
			lk_device_ref: H,
			[NAME]: tok('1')
		});
		const upstream = stubFetch(() => Promise.resolve(Response.json({ ok: true })));
		await proxyPost({
			request: new Request('http://app/api/v1/auth/me/mfa/recovery-codes', {
				method: 'POST',
				headers: {
					'x-csrf-token': 'csrf-1',
					'content-type': 'application/json',
					[SCOPE_CONTEXT_HEADER]: scopeFingerprint(
						readOperatorScope(cookies as never),
						cookies as never
					)
				},
				body: '{}'
			}),
			params: { path: 'v1/auth/me/mfa/recovery-codes' },
			cookies,
			locals: {},
			getClientAddress: () => '203.0.113.9'
		} as never);
		expect(new Headers(upstream.mock.calls[0][1].headers).get('authorization')).toBe(
			`Bearer ${imp}`
		);
		expect(headerOf(upstream)).toBeNull();
	});
});

describe('a stale session ref is never reused by a new session', () => {
	it('a sign-in choice whose parked ref fails its MAC leaves no lk_device_ref (the old one is deleted)', async () => {
		const f = stubFetch(() => Promise.resolve(json(200, session({ device_token: tok('9') }))));
		const cookies = jar({
			lk_company_choice: 'choice-tok',
			lk_company_choice_ref: hashOf('b@x.co'), // forged
			lk_device_ref: hashOf('old-session@x.co') // the previous session's email
		});
		await thrown(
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
		expect(headerOf(f)).toBeNull();
		expect(cookies.store.get('lk_device_ref')).toBeUndefined();
	});
});

describe('M-5: a 423 without a usable wait still names the browser', () => {
	it('the fallback line says the browser and the admin, without a time', async () => {
		const en = (await import('#lib/i18n/locales/en.json')).default as {
			auth: { signin: { lockedLater: string } };
		};
		expect(en.auth.signin.lockedLater).toBe(
			"Too many wrong passwords for this address from this browser. Try again later, or ask your company's admin to reset your password."
		);
	});
});
