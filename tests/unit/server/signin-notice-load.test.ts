/**
 * The sign-in page's load takes the notice ONCE: it hands the page a name from the fixed list (or
 * nothing) and deletes the cookie whatever it held, so a reload shows nothing. It also drops any
 * parked company choice: arriving at sign-in abandons the half-finished one (review I-3).
 */
import { describe, expect, it, vi } from 'vitest';
import { load } from '../../../src/routes/(auth)/signin/+page.server.ts';
import { SIGNIN_NOTICES } from '#lib/api/signin-notice.ts';

function jar(values: Record<string, string> = {}) {
	const store = new Map(Object.entries(values));
	return {
		store,
		get: (n: string) => store.get(n),
		set: vi.fn(),
		delete: vi.fn((n: string, _opts: { path: string }) => void store.delete(n))
	};
}
const run = (cookies: ReturnType<typeof jar>) =>
	(load as (e: never) => unknown)({ cookies } as never) as { notice: string | null };
/** The deletes of one cookie (the load also drops the company choice on every visit). */
const deletesOf = (cookies: ReturnType<typeof jar>, name: string) =>
	cookies.delete.mock.calls.filter(([n]) => n === name);

describe('signin load: the notice', () => {
	it.each(SIGNIN_NOTICES)('%s reaches the page once', (notice) => {
		const cookies = jar({ lk_signin_notice: notice });
		expect(run(cookies)).toEqual({ notice });
		expect(deletesOf(cookies, 'lk_signin_notice')).toEqual([
			['lk_signin_notice', { path: '/signin' }]
		]);
		// the reload: the cookie is gone, so is the sentence
		expect(run(cookies)).toEqual({ notice: null });
		expect(deletesOf(cookies, 'lk_signin_notice')).toHaveLength(1);
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it.each(['idle_timeout', '<b>x</b>', 'eyJhbGciOiJIUzI1NiJ9.e30.sig', ''])(
		'an unknown value (%j) shows nothing and is deleted',
		(value) => {
			const cookies = jar({ lk_signin_notice: value });
			expect(run(cookies)).toEqual({ notice: null });
			expect(deletesOf(cookies, 'lk_signin_notice')).toEqual([
				['lk_signin_notice', { path: '/signin' }]
			]);
		}
	);

	it('no cookie: nothing shown, nothing written, and no other cookie is read into the page', () => {
		const cookies = jar({ lk_access: 'tok', lk_refresh: 'r', lk_csrf: 'c' });
		expect(run(cookies)).toEqual({ notice: null });
		expect(deletesOf(cookies, 'lk_signin_notice')).toEqual([]);
		expect(cookies.delete.mock.calls.map(([n]) => n)).not.toContain('lk_access');
		expect(cookies.delete.mock.calls.map(([n]) => n)).not.toContain('lk_refresh');
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it('every visit drops a parked company choice (the browser sends it only to the picker, so always)', () => {
		const cookies = jar();
		run(cookies);
		expect(deletesOf(cookies, 'lk_company_choice')).toEqual([
			['lk_company_choice', { path: '/choose-company' }]
		]);
	});
});
