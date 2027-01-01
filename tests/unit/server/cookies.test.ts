import type { Cookies } from '@sveltejs/kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	COMPANY_CHOICE_COOKIE,
	clearAuthCookies,
	clearCompanyChoice,
	clearSigninNotice,
	readCompanyChoice,
	setCompanyChoice,
	setAuthCookies,
	setMustChangePassword,
	setSigninNotice,
	takeSigninNotice
} from '#lib/server/cookies.ts';
import { SIGNIN_NOTICES } from '#lib/api/signin-notice.ts';
import { cookiesFrom } from '../../support/server-event-fakes.ts';

// The one switch the cookies read for `Secure` and the `__Host-` prefix: off (dev / test) unless a test turns it on.
const prod = vi.hoisted(() => ({ on: false }));
vi.mock('#lib/server/config.ts', () => ({ isProd: () => prod.on }));
afterEach(() => {
	prod.on = false;
});

type Call = { name: string; value?: string; opts: NonNullable<Parameters<Cookies['set']>[2]> };
function fakeCookies(existing: Record<string, string> = {}) {
	const sets: Call[] = [];
	const deletes: Call[] = [];
	return {
		sets,
		deletes,
		jar: cookiesFrom({
			set: (name: string, value: string, opts: Parameters<Cookies['set']>[2]) =>
				sets.push({ name, value, opts: opts! }),
			delete: (name: string, opts: Parameters<Cookies['delete']>[1]) =>
				deletes.push({ name, opts: opts! }),
			get: (name: string) => existing[name]
		})
	};
}

describe('auth cookies', () => {
	it('sets the refresh cookie on Path=/ so the proxy, layout and logout receive it', () => {
		const c = fakeCookies();
		setAuthCookies(c.jar, 'acc', 'ref');
		const refresh = c.sets.find((s) => s.name === 'lk_refresh');
		expect(refresh?.opts).toMatchObject({ path: '/', httpOnly: true, sameSite: 'strict' });
	});

	it('gives the csrf cookie the refresh lifetime, not the access lifetime', () => {
		const c = fakeCookies();
		setAuthCookies(c.jar, 'acc', 'ref');
		const csrf = c.sets.find((s) => s.name === 'lk_csrf');
		const refresh = c.sets.find((s) => s.name === 'lk_refresh');
		expect(csrf?.opts.maxAge).toBe(refresh?.opts.maxAge);
		expect(csrf?.opts.httpOnly).toBe(false);
	});

	it("matches Go's lifetimes: 10 min access, 14 days refresh / csrf / must-change-password", () => {
		const c = fakeCookies();
		setAuthCookies(c.jar, 'acc', 'ref');
		const maxAge = (name: string) => c.sets.find((s) => s.name === name)?.opts.maxAge;
		expect(maxAge('lk_access')).toBe(600);
		expect(maxAge('lk_refresh')).toBe(1_209_600);
		expect(maxAge('lk_csrf')).toBe(1_209_600);
		const mcp = fakeCookies();
		setMustChangePassword(mcp.jar, true);
		expect(mcp.sets.find((s) => s.name === 'lk_mcp')?.opts.maxAge).toBe(1_209_600);
	});

	it('clears the refresh cookie on both the new and the legacy path', () => {
		const c = fakeCookies();
		clearAuthCookies(c.jar);
		const paths = c.deletes.filter((d) => d.name === 'lk_refresh').map((d) => d.opts.path);
		expect(paths).toEqual(expect.arrayContaining(['/', '/auth/refresh']));
	});

	it('keeps the existing csrf value but renews its expiry when keepCsrf is set', () => {
		const c = fakeCookies({ lk_csrf: 'existing' });
		setAuthCookies(c.jar, 'acc', 'ref', { keepCsrf: true });
		const csrf = c.sets.find((s) => s.name === 'lk_csrf');
		expect(csrf?.value).toBe('existing');
		expect(csrf?.opts.maxAge).toBe(14 * 24 * 3600);
		expect(csrf?.opts.httpOnly).toBe(false);
	});

	it('still mints a csrf cookie with keepCsrf when none exists', () => {
		const c = fakeCookies();
		setAuthCookies(c.jar, 'acc', 'ref', { keepCsrf: true });
		expect(c.sets.find((s) => s.name === 'lk_csrf')).toBeDefined();
	});
});

describe('the company-choice cookie (ADR 0079)', () => {
	const inSeconds = (s: number) => new Date(Date.now() + s * 1000).toISOString();

	it("holds Go's opaque token only, httpOnly, Strict, on the picker's path, until it expires", () => {
		const c = fakeCookies();
		setCompanyChoice(c.jar, 'opaque-tok', inSeconds(240));
		expect(c.sets).toHaveLength(1);
		const [set] = c.sets;
		expect([set.name, set.value]).toEqual([COMPANY_CHOICE_COOKIE, 'opaque-tok']);
		expect(set.opts).toMatchObject({
			httpOnly: true,
			sameSite: 'strict',
			path: '/choose-company',
			secure: false
		});
		expect(set.opts.maxAge).toBeGreaterThanOrEqual(239);
		expect(set.opts.maxAge).toBeLessThanOrEqual(240);
	});

	it.each([
		['already expired', -30, 1],
		['beyond five minutes', 3_600, 300]
	])('a lifetime %s is clamped to 1..300 seconds', (_l, seconds, maxAge) => {
		const c = fakeCookies();
		setCompanyChoice(c.jar, 't', inSeconds(seconds));
		expect(c.sets[0].opts.maxAge).toBe(maxAge);
	});

	it('is Secure in production', () => {
		prod.on = true;
		const c = fakeCookies();
		setCompanyChoice(c.jar, 't', inSeconds(60));
		expect(c.sets[0].opts.secure).toBe(true);
	});

	it('read: the token, or null when there is none', () => {
		expect(readCompanyChoice(fakeCookies({ lk_company_choice: 'tok' }).jar)).toBe('tok');
		expect(readCompanyChoice(fakeCookies().jar)).toBeNull();
		expect(readCompanyChoice(fakeCookies({ lk_company_choice: '' }).jar)).toBeNull();
	});

	it('is cleared on its own path, and with the session cookies', () => {
		const own = fakeCookies();
		clearCompanyChoice(own.jar);
		expect(own.deletes).toEqual([
			{ name: 'lk_company_choice', opts: { path: '/choose-company' } },
			{ name: 'lk_company_choice_ref', opts: { path: '/choose-company' } }
		]);
		const all = fakeCookies();
		clearAuthCookies(all.jar);
		expect(all.deletes).toContainEqual({
			name: 'lk_company_choice',
			opts: { path: '/choose-company' }
		});
	});
});

describe('the sign-in notice cookie', () => {
	it.each(SIGNIN_NOTICES)(
		'%s: the name only, on /signin, for two minutes, httpOnly (only the server reads it)',
		(notice) => {
			const c = fakeCookies();
			setSigninNotice(c.jar, notice);
			expect(c.sets).toEqual([
				{
					name: 'lk_signin_notice',
					value: notice,
					opts: { path: '/signin', maxAge: 120, sameSite: 'lax', secure: false, httpOnly: true }
				}
			]);
		}
	);

	it('is Secure in production, like the session cookies', () => {
		prod.on = true;
		const c = fakeCookies();
		setSigninNotice(c.jar, 'session_expired');
		setAuthCookies(c.jar, 'acc', 'ref');
		const secure = (name: string) => c.sets.find((s) => s.name === name)?.opts.secure;
		expect(secure('lk_signin_notice')).toBe(true);
		expect(secure('lk_signin_notice')).toBe(secure('lk_refresh'));
	});

	it.each([
		['an unknown reason', 'idle_timeout'],
		['a hostile value', 'session_expired\r\nSet-Cookie: lk_access=x'],
		['markup', '<img src=x onerror=alert(1)>'],
		['a token', 'eyJhbGciOiJIUzI1NiJ9.e30.sig'],
		['empty', ''],
		['missing', undefined],
		['null', null],
		['an object', { reason: 'session_expired' }]
	])('%s sets nothing', (_label, value) => {
		const c = fakeCookies();
		setSigninNotice(c.jar, value);
		expect(c.sets).toEqual([]);
		expect(c.deletes).toEqual([]);
	});

	it('is cleared on its own path', () => {
		const c = fakeCookies({ lk_signin_notice: 'session_expired' });
		clearSigninNotice(c.jar);
		expect(c.deletes).toEqual([{ name: 'lk_signin_notice', opts: { path: '/signin' } }]);
	});

	it('clearing the session cookies (sign-out) sets no notice and leaves none behind to set', () => {
		const c = fakeCookies();
		clearAuthCookies(c.jar);
		expect(c.sets).toEqual([]);
		expect(c.deletes.map((d) => d.name)).not.toContain('lk_signin_notice');
	});

	const DELETED = [{ name: 'lk_signin_notice', opts: { path: '/signin' } }];

	it.each(SIGNIN_NOTICES)('take: %s is returned once and the cookie is deleted', (notice) => {
		const c = fakeCookies({ lk_signin_notice: notice });
		expect(takeSigninNotice(c.jar)).toBe(notice);
		expect(c.deletes).toEqual(DELETED);
		expect(c.sets).toEqual([]);
	});

	it.each([
		'idle_timeout',
		'Session_Expired',
		'session_expired;x',
		'<script>alert(1)</script>',
		'eyJhbGciOiJIUzI1NiJ9.e30.sig',
		''
	])('take: an unknown value (%j) names nothing and is deleted all the same', (value) => {
		const c = fakeCookies({ lk_signin_notice: value });
		expect(takeSigninNotice(c.jar)).toBeNull();
		expect(c.deletes).toEqual(DELETED);
	});

	it('take: no cookie, nothing returned and nothing written', () => {
		const c = fakeCookies({ lk_csrf: 'abc' });
		expect(takeSigninNotice(c.jar)).toBeNull();
		expect(c.deletes).toEqual([]);
		expect(c.sets).toEqual([]);
	});
});
