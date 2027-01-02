/**
 * The sign-in page's load takes the notice ONCE: it hands the page a name from the fixed list (or
 * nothing) and deletes the cookie whatever it held, so a reload shows nothing. It also drops any
 * parked company choice: arriving at sign-in abandons the half-finished one (review I-3).
 */
import type { Cookies } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { load } from '../../../src/routes/(auth)/signin/+page.server.ts';
import { SIGNIN_NOTICES } from '#lib/api/signin-notice.ts';
import { eventFrom, cookiesFrom } from '../../support/server-event-fakes.ts';

function jar(values: Record<string, string> = {}) {
	const store = new Map(Object.entries(values));
	return cookiesFrom({
		store,
		get: (n: string) => store.get(n),
		set: vi.fn(),
		delete: vi.fn((n: string, _opts?: Parameters<Cookies['delete']>[1]) => void store.delete(n))
	});
}
const run = (cookies: ReturnType<typeof jar>) =>
	load(eventFrom({ cookies })) as { notice: string | null };
/** What one visit deletes besides the notice: the parked company choice and second factor, always. */
const CHOICE_DELETES = [
	['lk_company_choice', { path: '/choose-company' }],
	['lk_company_choice_ref', { path: '/choose-company' }],
	['lk_mfa', { path: '/signin' }],
	['lk_mfa_ref', { path: '/signin' }]
];
const NOTICE_DELETE = ['lk_signin_notice', { path: '/signin' }];

describe('signin load: the notice', () => {
	it.each(SIGNIN_NOTICES)('%s reaches the page once', (notice) => {
		const cookies = jar({ lk_signin_notice: notice });
		expect(run(cookies)).toEqual({ notice });
		expect(cookies.delete.mock.calls).toEqual([...CHOICE_DELETES, NOTICE_DELETE]);
		// the reload: the cookie is gone, so is the sentence; the second visit drops only the choice
		expect(run(cookies)).toEqual({ notice: null });
		expect(cookies.delete.mock.calls).toEqual([
			...CHOICE_DELETES,
			NOTICE_DELETE,
			...CHOICE_DELETES
		]);
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it.each(['idle_timeout', '<b>x</b>', 'eyJhbGciOiJIUzI1NiJ9.e30.sig', ''])(
		'an unknown value (%j) shows nothing and is deleted',
		(value) => {
			const cookies = jar({ lk_signin_notice: value });
			expect(run(cookies)).toEqual({ notice: null });
			expect(cookies.delete.mock.calls).toEqual([...CHOICE_DELETES, NOTICE_DELETE]);
		}
	);

	it('no cookie: nothing shown, nothing written, and no other cookie is read into the page', () => {
		const cookies = jar({ lk_access: 'tok', lk_refresh: 'r', lk_csrf: 'c' });
		expect(run(cookies)).toEqual({ notice: null });
		expect(cookies.delete.mock.calls).toEqual([...CHOICE_DELETES]);
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it('every visit drops a parked company choice (the browser sends it only to the picker, so always)', () => {
		const cookies = jar();
		run(cookies);
		expect(cookies.delete.mock.calls).toEqual([...CHOICE_DELETES]);
	});
});
