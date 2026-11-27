/**
 * Forgot password and "Check your email": the answer is the same whether or not the address has an account, so the
 * second screen says "if"; it names the address the person typed, counts a pause before the link may be sent again,
 * and "Send it again" returns to the form with the address in it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';

vi.mock('$app/forms', () => ({
	enhance: () => ({ destroy() {} }),
	applyAction: async () => {},
	deserialize: () => ({})
}));
vi.mock('$app/state', () => ({ page: { url: new URL('http://x/forgot-password'), data: {} } }));
vi.mock('$app/paths', () => ({ resolve: (p: string) => `/${p}` }));

import ForgotPasswordForm from '#lib/features/auth/components/ForgotPasswordForm.svelte';
import en from '../../../src/lib/i18n/locales/en.json';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let props: { form?: Record<string, unknown> };

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
	target = document.body.appendChild(document.createElement('div'));
	props = reactiveProps<{ form?: Record<string, unknown> }>({});
	component = mount(ForgotPasswordForm, { target, props: props as never });
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	vi.useRealTimers();
});

const h1 = () => target.querySelector('h1')?.textContent;
const emailInput = () => target.querySelector<HTMLInputElement>('input[name="email"]')!;
const type = (value: string) => {
	const input = emailInput();
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const answer = () => {
	props.form = { submitted: true };
	flushSync();
};
const controls = () => [...target.querySelectorAll('button, a')].map((b) => b.textContent?.trim());
/** "Send it again": a link (it works without JavaScript); with JavaScript it returns to the form. */
const sendAgain = () =>
	[...target.querySelectorAll<HTMLAnchorElement>('a')].find(
		(a) => a.textContent?.trim() === en.auth.checkEmail.again
	)!;

describe('the form', () => {
	it('is the forgot-password screen with its key icon, one field and one button', () => {
		expect(h1()).toBe(en.auth.forgotPassword.title);
		expect(emailInput().getAttribute('autocomplete')).toBe('username');
		expect(target.querySelector('button[type="submit"]')?.textContent?.trim()).toBe(
			en.auth.forgotPassword.submit
		);
	});
});

describe('Check your email', () => {
	it('says "if" and names the address the person typed, never "we sent it to your account"', () => {
		type('priya@shreelifecare.in');
		answer();
		expect(h1()).toBe(en.auth.checkEmail.title);
		expect(target.textContent).toContain(
			'If priya@shreelifecare.in has a LeadKart account, a link is on its way. It works for 1 hour.'
		);
		expect(target.querySelector('form')).toBeNull();
	});

	it('offers the way back to sign-in as a link', () => {
		type('priya@shreelifecare.in');
		answer();
		const back = [...target.querySelectorAll('a')].find(
			(a) => a.textContent?.trim() === en.auth.forgotPassword.backToSignin
		);
		expect(back?.getAttribute('href')).toBe('/signin');
	});

	it('counts the pause before the link may be sent again, then offers "Send it again"', () => {
		type('priya@shreelifecare.in');
		answer();
		const status = () => target.querySelector('[role="status"]')?.textContent?.trim();
		expect(status()).toBe('Nothing yet? You can send it again in 60 seconds.');
		vi.advanceTimersByTime(20_000);
		flushSync();
		expect(status()).toBe('Nothing yet? You can send it again in 40 seconds.');
		expect(controls()).not.toContain(en.auth.checkEmail.again);
		vi.advanceTimersByTime(40_000);
		flushSync();
		expect(controls()).toContain(en.auth.checkEmail.again);
		expect(target.querySelector('[role="status"]')).toBeNull();
	});

	it('names the address the answer echoes (the page reached without JavaScript holds nothing else)', () => {
		props.form = { submitted: true, values: { email: 'priya@shreelifecare.in' } };
		unmount(component!);
		component = mount(ForgotPasswordForm, { target, props: props as never });
		flushSync();
		expect(target.textContent).toContain('If priya@shreelifecare.in has a LeadKart account');
	});

	it('"Send it again" is a link to this page, so it works without JavaScript', () => {
		type('priya@shreelifecare.in');
		answer();
		vi.advanceTimersByTime(60_000);
		flushSync();
		expect(sendAgain().getAttribute('href')).toBe('/forgot-password');
	});

	it("a refused request (too many) waits out Go's Retry-After on the form: the button is off, the seconds count", () => {
		props.form = {
			values: { email: 'priya@shreelifecare.in' },
			fieldKeys: {},
			fieldMessages: {},
			formErrorKey: 'auth.errors.rateLimitedWait',
			retryAfterSeconds: 30
		};
		flushSync();
		expect(target.textContent).toContain('30 seconds');
		expect(target.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(target.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
		// then says it, as sign-in does (the shared wait)
		expect(target.textContent).toContain(en.auth.signin.canRetryNow);
	});

	it('"Send it again" goes back to the form with the address already in it', () => {
		type('priya@shreelifecare.in');
		answer();
		vi.advanceTimersByTime(60_000);
		flushSync();
		sendAgain().click();
		flushSync();
		expect(h1()).toBe(en.auth.forgotPassword.title);
		expect(emailInput().value).toBe('priya@shreelifecare.in');
	});

	it('each new answer shows the screen again and restarts the pause', () => {
		type('priya@shreelifecare.in');
		answer();
		vi.advanceTimersByTime(60_000);
		flushSync();
		sendAgain().click();
		flushSync();
		answer();
		expect(h1()).toBe(en.auth.checkEmail.title);
		expect(target.querySelector('[role="status"]')?.textContent).toContain('60 seconds');
	});

	it('keeps the one-second line grammatical', () => {
		type('priya@shreelifecare.in');
		answer();
		vi.advanceTimersByTime(59_000);
		flushSync();
		expect(target.querySelector('[role="status"]')?.textContent).toContain('1 second.');
	});
});
