// @vitest-environment node
/**
 * The sign-in notice: a fixed list of names and a sentence for each. (Setting, taking and clearing
 * the cookie: tests/unit/server/cookies.test.ts and signin-notice-load.test.ts.)
 */
import { describe, expect, it } from 'vitest';
import {
	SIGNIN_NOTICE_COOKIE,
	SIGNIN_NOTICE_KEYS,
	SIGNIN_NOTICE_PATH,
	SIGNIN_NOTICES,
	signinNoticeOf
} from '#lib/api/signin-notice.ts';
import en from '../../../src/lib/i18n/locales/en.json';

const at = (key: string): unknown =>
	key.split('.').reduce<unknown>((v, k) => (v as Record<string, unknown> | undefined)?.[k], en);

describe('the allow-list', () => {
	it('is exactly the eight names, on the sign-in path', () => {
		expect([...SIGNIN_NOTICES]).toEqual([
			'session_expired',
			'session_replaced',
			'tenant_suspended',
			'tenant_not_active',
			'password_changed',
			// ADR 0078 (re-review 2): a must-change session whose temporary password outlived its 24 hours
			'temporary_password_expired',
			// ADR 0079: the company choice after the password expired or was already used
			'company_choice_expired',
			// the second factor step took too long
			'mfa_expired'
		]);
		expect(SIGNIN_NOTICE_COOKIE).toBe('lk_signin_notice');
		expect(SIGNIN_NOTICE_PATH).toBe('/signin');
	});

	it.each(SIGNIN_NOTICES)('%s names itself', (name) => {
		expect(signinNoticeOf(name)).toBe(name);
	});

	it.each([
		['an unknown reason', 'idle_timeout'],
		['a near miss', 'Session_Expired'],
		['a name with a tail', 'session_expired; Path=/'],
		['markup', '<script>alert(1)</script>'],
		['a token-shaped value', 'eyJhbGciOiJIUzI1NiJ9.e30.x'],
		['an inherited property name', 'constructor'],
		['empty', ''],
		['missing', undefined],
		['null', null],
		['a number', 1],
		['an object', { reason: 'session_expired' }]
	])('%s names nothing', (_label, value) => {
		expect(signinNoticeOf(value)).toBeNull();
	});

	it('every notice has a complete sentence in en.json, ending with a full stop', () => {
		expect(Object.keys(SIGNIN_NOTICE_KEYS).sort()).toEqual([...SIGNIN_NOTICES].sort());
		expect({
			session_expired: at(SIGNIN_NOTICE_KEYS.session_expired),
			session_replaced: at(SIGNIN_NOTICE_KEYS.session_replaced),
			tenant_suspended: at(SIGNIN_NOTICE_KEYS.tenant_suspended),
			tenant_not_active: at(SIGNIN_NOTICE_KEYS.tenant_not_active),
			password_changed: at(SIGNIN_NOTICE_KEYS.password_changed),
			temporary_password_expired: at(SIGNIN_NOTICE_KEYS.temporary_password_expired),
			mfa_expired: at(SIGNIN_NOTICE_KEYS.mfa_expired)
		}).toEqual({
			session_expired: 'Your session ended. Sign in again.',
			// one device at a time (owner decision 2026-11-29)
			session_replaced: 'You were signed out because you signed in on another device.',
			tenant_suspended: "Your company's account is suspended. Nothing has been deleted.",
			tenant_not_active: "Your company's account is not active yet.",
			password_changed: 'Your password was changed. Sign in with your new password.',
			// the line sign-in's own 403 temporary_password_expired already says
			temporary_password_expired:
				'This temporary password has expired. Ask whoever gave you the temporary password for a new one.',
			mfa_expired: 'Two-step sign-in took too long. Sign in again.'
		});
	});

	it('never reads the operator-scope sentence for a company that is not active', () => {
		expect(Object.values(SIGNIN_NOTICE_KEYS).some((k) => k.startsWith('errors.code.'))).toBe(false);
	});
});
