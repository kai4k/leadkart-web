/**
 * The sign-in card: the lockout countdown renders from `onResult` (the banner shows the seconds left and the submit
 * button is off for the wait), and the fields carry the autocomplete values password managers rely on.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, tick, unmount } from 'svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { passwordPolicyHint } from '#lib/utils/password-policy.ts';

type After = (o: {
	result: { type: string; data?: unknown };
	update: () => Promise<void>;
	formElement: HTMLFormElement;
}) => Promise<void>;
const captured = vi.hoisted(() => ({ submit: undefined as unknown }));
vi.mock('$app/forms', () => ({
	enhance: (_n: unknown, submit: unknown) => {
		captured.submit = submit;
		return { destroy() {} };
	},
	applyAction: async () => {},
	deserialize: () => ({})
}));
vi.mock('$app/state', () => ({ page: { url: new URL('http://x/signin'), data: {} } }));
vi.mock('$app/paths', () => ({ resolve: (p: string) => `/${p}` }));
vi.mock('#lib/features/auth/api.ts', () => ({ fetchLoginChallenge: () => Promise.reject() }));
vi.mock('#lib/api/operator-scope.ts', () => ({ announceContextChange: vi.fn() }));

import SigninForm from '#lib/features/auth/components/SigninForm.svelte';
import type { SigninFormData } from '../../support/signin-form-data.ts';
import en from '../../../src/lib/i18n/locales/en.json';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
type Props = { form?: SigninFormData; notice?: unknown };
let props: Props;
beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
	target = document.body.appendChild(document.createElement('div'));
	props = reactiveProps<Props>({});
	component = mount(SigninForm, { target, props });
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	vi.useRealTimers();
});

const button = () => target.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const submitResult = async (type: string, data?: unknown) => {
	const form = target.querySelector('form')!;
	const after = await (
		captured.submit as (i: { formElement: HTMLFormElement; cancel: () => void }) => Promise<After>
	)({ formElement: form, cancel: vi.fn() });
	await (after as After)({
		result: { type, data },
		update: () => Promise.resolve(),
		formElement: form
	});
	flushSync();
	await tick();
};

describe('attempts left (A-3)', () => {
	const WRONG = {
		values: { email: 'a@b.co' },
		fieldKeys: {},
		fieldMessages: {},
		formErrorKey: 'auth.errors.invalidCredentials'
	};
	const remountWith = (form: SigninFormData) => {
		unmount(component!);
		target.remove();
		target = document.body.appendChild(document.createElement('div'));
		component = mount(SigninForm, { target, props: { form } });
		flushSync();
	};

	it('a wrong password says how many tries are left before the lockout', () => {
		remountWith({ ...WRONG, attemptsLeft: 3 });
		expect(target.textContent).toContain('Email or password is incorrect.');
		expect(target.textContent).toContain('3 attempts left');
	});

	it('one try left is said in the singular', () => {
		remountWith({ ...WRONG, attemptsLeft: 1 });
		expect(target.textContent).toContain('1 attempt left');
	});

	it('without a number from Go the plain line stands alone', () => {
		remountWith(WRONG);
		expect(target.textContent).toContain('Email or password is incorrect.');
		expect(target.textContent).not.toMatch(/attempts? left/);
	});
});

describe('lockout countdown', () => {
	it('a 423 result disables the submit button, shows the seconds left, counts down, and re-enables', async () => {
		props.form = {
			values: { email: 'a@b.co' },
			fieldKeys: {},
			fieldMessages: {},
			formErrorKey: 'auth.errors.accountLocked',
			retryAfterSeconds: 3
		};
		flushSync();
		await submitResult('failure', { retryAfterSeconds: 3 });
		expect(button().disabled).toBe(true);
		expect(target.textContent).toContain('3 seconds');
		vi.advanceTimersByTime(1000);
		flushSync();
		expect(target.textContent).toContain('2 seconds');
		expect(button().disabled).toBe(true);
		vi.advanceTimersByTime(2000);
		flushSync();
		expect(button().disabled).toBe(false);
	});

	const LOCKED = {
		values: { email: 'a@b.co' },
		fieldKeys: {},
		fieldMessages: {},
		formErrorKey: 'auth.errors.accountLocked'
	};
	const remount = (form: SigninFormData) => {
		unmount(component!);
		target.remove();
		target = document.body.appendChild(document.createElement('div'));
		component = mount(SigninForm, { target, props: { form } });
		flushSync();
	};

	it('the first paint of a 423 already shows the server number and the button off (no result handled yet)', () => {
		remount({ ...LOCKED, retryAfterSeconds: 30 });
		expect(target.textContent).toContain('30 seconds');
		expect(button().disabled).toBe(true);
		vi.advanceTimersByTime(1000);
		flushSync();
		expect(target.textContent).toContain('29 seconds');
	});

	it('when the countdown reaches zero the line says "You can try again now." and never "0 seconds"', () => {
		remount({ ...LOCKED, retryAfterSeconds: 2 });
		vi.advanceTimersByTime(2000);
		flushSync();
		expect(target.textContent).toContain(en.auth.signin.canRetryNow);
		expect(target.textContent).not.toContain(' 0 seconds');
		expect(button().disabled).toBe(false);
	});

	it.each([undefined, 0, -3, Number.NaN, 'soon'])(
		'a 423 with no usable seconds (%s) says to try later, with no zero, negative or NaN',
		(seconds) => {
			// @ts-expect-error a wait that is not a number must read as unusable
			remount({ ...LOCKED, retryAfterSeconds: seconds });
			expect(target.textContent).toContain(en.auth.signin.lockedLater);
			expect(target.textContent).not.toContain('NaN');
			expect(target.textContent).not.toContain(' 0 seconds');
			expect(button().disabled).toBe(false);
		}
	);

	it('a second 423 does not start a second interval (the countdown must not run at double speed)', async () => {
		remount({ ...LOCKED, retryAfterSeconds: 30 });
		await submitResult('failure', { retryAfterSeconds: 30 });
		await submitResult('failure', { retryAfterSeconds: 30 });
		expect(vi.getTimerCount()).toBe(1);
		vi.advanceTimersByTime(3000);
		flushSync();
		expect(target.textContent).toContain('27 seconds');
	});

	it('counts from a deadline: one late tick of a throttled background tab catches up all the time that passed', () => {
		remount({ ...LOCKED, retryAfterSeconds: 30 });
		vi.setSystemTime(Date.now() + 9000); // the tab was asleep: no tick ran
		vi.advanceTimersByTime(1000); // the one tick that finally runs
		flushSync();
		expect(target.textContent).toContain('20 seconds');
	});

	it('recomputes on visibilitychange, so a tab shown again is right before its next tick', () => {
		remount({ ...LOCKED, retryAfterSeconds: 30 });
		vi.setSystemTime(Date.now() + 12000);
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		expect(target.textContent).toContain('18 seconds');
		vi.setSystemTime(Date.now() + 60000);
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		expect(target.textContent).toContain(en.auth.signin.canRetryNow);
		expect(button().disabled).toBe(false);
	});

	it('any other result ends a countdown at once', async () => {
		await submitResult('failure', { retryAfterSeconds: 30 });
		expect(button().disabled).toBe(true);
		await submitResult('failure', {});
		expect(button().disabled).toBe(false);
	});

	it('no lockout: the button is enabled', () => {
		expect(button().disabled).toBe(false);
	});
});

describe('too many requests and a busy service count down like the lockout, in their own words', () => {
	const remount = (form: SigninFormData) => {
		unmount(component!);
		target.remove();
		target = document.body.appendChild(document.createElement('div'));
		component = mount(SigninForm, { target, props: { form } });
		flushSync();
	};
	const failure = (formErrorKey: string, retryAfterSeconds?: number) => ({
		values: { email: 'a@b.co' },
		fieldKeys: {},
		fieldMessages: {},
		formErrorKey,
		retryAfterSeconds
	});

	it('429 with seconds: "Too many requests. Try again in N seconds.", button off, then "You can try again now."', () => {
		remount(failure('auth.errors.rateLimitedWait', 7));
		expect(target.textContent).toContain('Too many requests. Try again in 7 seconds.');
		expect(button().disabled).toBe(true);
		vi.advanceTimersByTime(6000);
		flushSync();
		expect(target.textContent).toContain('Try again in 1 second.');
		expect(button().disabled).toBe(true);
		vi.advanceTimersByTime(1000);
		flushSync();
		expect(target.textContent).toContain(en.auth.signin.canRetryNow);
		expect(button().disabled).toBe(false);
	});

	it('503 service_busy with seconds: "The service is busy. Try again in N seconds."', () => {
		remount(failure('auth.errors.serviceBusyWait', 2));
		expect(target.textContent).toContain('The service is busy. Try again in 2 seconds.');
		expect(button().disabled).toBe(true);
		vi.advanceTimersByTime(2000);
		flushSync();
		expect(target.textContent).toContain(en.auth.signin.canRetryNow);
		expect(button().disabled).toBe(false);
	});

	it.each([
		['auth.errors.rateLimitedWait', en.auth.errors.rateLimited],
		['auth.errors.serviceBusyWait', en.errors.code.service_busy]
	])('%s with no usable seconds says the plain line, never a placeholder or zero', (key, plain) => {
		remount(failure(key, Number.NaN));
		expect(target.textContent).toContain(plain);
		expect(target.textContent).not.toContain('{seconds}');
		expect(target.textContent).not.toContain('NaN');
		expect(button().disabled).toBe(false);
	});

	it('nothing is submitted on its own when a wait ends (no automatic retry)', () => {
		const submitSpy = vi.spyOn(HTMLFormElement.prototype, 'requestSubmit');
		remount(failure('auth.errors.serviceBusyWait', 2));
		vi.advanceTimersByTime(5000);
		flushSync();
		expect(submitSpy).not.toHaveBeenCalled();
		submitSpy.mockRestore();
	});

	it.each([
		['auth.errors.tenantSuspended', en.auth.suspended.company],
		['auth.errors.tenantNotActive', en.auth.suspended.inactive],
		['auth.errors.accountSuspended', en.auth.suspended.account]
	])('%s: the suspension screen in place of the form, no countdown', (key, copy) => {
		remount(failure(key));
		expect(target.querySelector('h1')?.textContent).toBe(copy.title);
		expect(target.textContent).toContain(copy.body);
		expect(target.querySelector('form')).toBeNull();
		expect(vi.getTimerCount()).toBe(0);
	});

	it('an expired temporary password is a line on the form that says to ask whoever gave the password', () => {
		remount(failure('auth.errors.temporaryPasswordExpired'));
		expect(target.querySelector('form')).not.toBeNull();
		const text = target.textContent ?? '';
		expect(text).toContain(en.auth.errors.temporaryPasswordExpired);
		expect(en.auth.errors.temporaryPasswordExpired).toMatch(/expired/);
		// a member's temporary password came from their admin, an owner's from LeadKart: the line names neither
		expect(en.auth.errors.temporaryPasswordExpired).toMatch(/whoever gave you/);
	});

	it('a switched-off sign-in is a line on the form that sends the person to their company admin (review M7)', () => {
		remount(failure('auth.errors.membershipSwitchedOff'));
		expect(target.querySelector('form')).not.toBeNull();
		expect(target.textContent ?? '').toContain(en.auth.errors.membershipSwitchedOff);
		expect(en.auth.errors.membershipSwitchedOff).toMatch(/switched off/);
		expect(en.auth.errors.membershipSwitchedOff).toMatch(/company's admin/);
	});

	it('a suspended account is sent to LeadKart support, who can lift it, not to the company admin', () => {
		// Go answers account_suspended only for a person LeadKart paused (inactive or globally suspended,
		// person.MaySignIn); a company admin has no control that lifts it.
		remount(failure('auth.errors.accountSuspended'));
		const text = target.textContent ?? '';
		expect(text).toMatch(/paused by LeadKart/);
		expect(text).toMatch(/LeadKart support/);
		expect(text).toMatch(/Nothing has been deleted/);
		expect(text).not.toMatch(/company's admin to turn it back on/);
		// the card's body says who lifts it; the short refusal only states it (review prodweb-A-rest M7: no
		// "contact ..." instruction in a sentence, the card offers the Contact support link)
		expect(en.auth.suspended.account.body).toMatch(/LeadKart support/);
		for (const copy of [en.auth.suspended.account.body, en.auth.errors.accountSuspended])
			expect(copy).not.toMatch(/Ask your company's admin/);
	});

	it('the suspension screen has one way on: back to the sign-in form', () => {
		remount(failure('auth.errors.tenantSuspended'));
		const back = [...target.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === en.auth.suspended.back
		)!;
		back.click();
		flushSync();
		expect(target.querySelector('h1')?.textContent).toBe(en.auth.signin.title);
		expect(target.querySelector('form')).not.toBeNull();
	});

	it('the lockout line says "1 second", not "1 seconds"', () => {
		remount(failure('auth.errors.accountLocked', 1));
		expect(target.textContent).toContain('Try again in 1 second, or ask');
	});
});

describe('the fields', () => {
	it('email is username, password is current-password', () => {
		expect(target.querySelector('input[name="email"]')!.getAttribute('autocomplete')).toBe(
			'username'
		);
		expect(target.querySelector('input[name="password"]')!.getAttribute('autocomplete')).toBe(
			'current-password'
		);
	});

	it('the sign-in form is not scoped (nothing signed in yet) and has no leave guard prompt text', () => {
		expect(target.querySelector('input[type="hidden"]')).toBeNull();
	});
});

describe('the sign-in notice (why the person is here again)', () => {
	// what the page's server load took from the cookie (tests/unit/server/signin-notice-load.test.ts)
	const remountWith = (notice?: unknown) => {
		unmount(component!);
		target.remove();
		target = document.body.appendChild(document.createElement('div'));
		props = reactiveProps<Props>({ notice });
		component = mount(SigninForm, { target, props });
		flushSync();
	};
	// the region is always there (a live region inserted with its text is often not announced); what varies is its text
	const status = () => target.querySelector('[role="status"]');
	const said = () => status()?.textContent?.trim() ?? '';

	it('password_changed: the sentence is shown above the form, as a status', () => {
		remountWith('password_changed');
		expect(said()).toBe(en.auth.signin.notice.passwordChanged);
		const form = target.querySelector('form')!;
		expect(status()!.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('session_replaced: the sentence above the ordinary sign-in form, as a status', () => {
		remountWith('session_replaced');
		expect(said()).toBe('You were signed out because you signed in on another device.');
		expect(target.querySelector('h1')?.textContent).toBe(en.auth.signin.title);
		expect(target.querySelector('form')).not.toBeNull();
	});

	it('temporary_password_expired: the sentence above the ordinary form, as a status (no JS needed: the load took the cookie)', () => {
		remountWith('temporary_password_expired');
		expect(said()).toBe(en.auth.errors.temporaryPasswordExpired);
		expect(target.querySelector('h1')?.textContent).toBe(en.auth.signin.title);
		expect(target.querySelector('form')).not.toBeNull();
	});

	it('session_expired: its own screen ("You were signed out"), the same form, no status line', () => {
		remountWith('session_expired');
		expect(target.querySelector('h1')?.textContent).toBe(en.auth.signin.expired.title);
		expect(target.textContent).toContain(en.auth.signin.expired.subtitle);
		expect(target.querySelector('form')).not.toBeNull();
		expect(said()).toBe('');
	});

	it('the signed-out screen stays what it is after a wrong password (until the person signs in)', async () => {
		remountWith('session_expired');
		await submitResult('failure', {});
		expect(target.querySelector('h1')?.textContent).toBe(en.auth.signin.expired.title);
	});

	it.each([
		['tenant_suspended', en.auth.suspended.company],
		['tenant_not_active', en.auth.suspended.inactive]
	])('%s: the suspension screen in place of the form', (name, copy) => {
		remountWith(name);
		expect(target.querySelector('h1')?.textContent).toBe(copy.title);
		expect(target.querySelector('form')).toBeNull();
	});

	it.each(['idle_timeout', '<b>x</b>', '', null, undefined, 7])(
		'a value that is not one of the four (%j) shows nothing',
		(value) => {
			remountWith(value);
			expect(said()).toBe('');
			expect(target.querySelector('h1')?.textContent).toBe(en.auth.signin.title);
			expect(target.innerHTML).not.toContain('<b>x</b>');
		}
	);

	it('the next answer of the form replaces the notice (one message at a time)', async () => {
		remountWith('password_changed');
		expect(said()).not.toBe('');
		await submitResult('failure', {});
		expect(said()).toBe('');
	});

	it('the suspension screen goes with its notice once the person goes back', () => {
		remountWith('tenant_suspended');
		[...target.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === en.auth.suspended.back)!
			.click();
		flushSync();
		expect(target.querySelector('form')).not.toBeNull();
		expect(said()).toBe('');
	});

	it('page data that no longer names the notice does not take the sentence away (it is said once, then stays)', () => {
		remountWith('password_changed');
		(props as { notice?: unknown }).notice = null;
		flushSync();
		expect(said()).toBe(en.auth.signin.notice.passwordChanged);
	});
});

describe('the password policy text states the server policy, not 12', () => {
	it('the default hint says 8 characters and the four classes; the server-keyed generic lines state no number', () => {
		const hint = passwordPolicyHint(null, (k, o) => get(_)(k, o));
		expect(hint).toContain('8 characters');
		expect(hint).not.toContain('12');
		for (const part of ['uppercase', 'lowercase', 'digit', 'symbol']) expect(hint).toContain(part);
		expect(en.account.security.changePassword.newPasswordHint).not.toMatch(/\d/);
	});
});
