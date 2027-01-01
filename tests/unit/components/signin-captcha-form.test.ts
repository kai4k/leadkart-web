/**
 * The sign-in form and its captcha (ADR 0093): nothing is fetched until the form is touched, the solution goes with
 * the submit, a refused sign-in gets a new challenge, a failed fetch never blocks, and the one status line shows
 * only while a submit is waiting.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, tick, unmount } from 'svelte';

type After = (o: {
	result: { type: string; data?: unknown };
	update: () => Promise<void>;
}) => Promise<void>;
type Submit = (i: {
	formElement: HTMLFormElement;
	formData: FormData;
	cancel: () => void;
}) => Promise<After | undefined>;
const h = vi.hoisted(() => ({
	submit: undefined as unknown,
	fetchChallenge: vi.fn(),
	solve: vi.fn()
}));
vi.mock('$app/forms', () => ({
	enhance: (_n: unknown, submit: unknown) => {
		h.submit = submit;
		return { destroy() {} };
	},
	applyAction: async () => {},
	deserialize: () => ({})
}));
vi.mock('$app/state', () => ({ page: { url: new URL('http://x/signin'), data: {} } }));
vi.mock('$app/paths', () => ({ resolve: (p: string) => `/${p}` }));
vi.mock('#lib/api/operator-scope.ts', () => ({ announceContextChange: vi.fn() }));
vi.mock('#lib/features/auth/api.ts', () => ({ fetchLoginChallenge: h.fetchChallenge }));
vi.mock('#lib/features/auth/captcha-solver.ts', async (original) => ({
	...(await original<object>()),
	solveInWorkers: h.solve
}));

import { ApiError, RateLimitError } from '#lib/api/api-errors.ts';
import SigninForm from '#lib/features/auth/components/SigninForm.svelte';
import { signinFormData } from '../../support/signin-form-data.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.fetchChallenge.mockResolvedValue({ parameters: { nonce: 'n' }, signature: 's' });
	h.solve.mockResolvedValue({ counter: 1, derivedKey: 'ab', time: 1 });
	target = document.body.appendChild(document.createElement('div'));
	component = mount(SigninForm, { target });
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

const form = () => target.querySelector('form')!;
const focus = () =>
	target.querySelector('input')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
const submit = (formData = new FormData(), cancel = vi.fn()) =>
	(h.submit as Submit)({ formElement: form(), formData, cancel });
const finish = async (after: After | undefined, type: string) => {
	await after!({ result: { type, data: {} }, update: () => Promise.resolve() });
	await tick();
};
const WAITING = 'Checking your browser before sign-in';

describe('SigninForm and the captcha', () => {
	it('asks for no challenge until the form is touched', () => {
		expect(h.fetchChallenge).not.toHaveBeenCalled();
		focus();
		focus();
		expect(h.fetchChallenge).toHaveBeenCalledTimes(1);
	});

	it('sends the solution with the sign-in', async () => {
		focus();
		const data = new FormData();
		await submit(data);
		expect(JSON.parse(atob(String(data.get('captcha'))))).toEqual({
			challenge: { parameters: { nonce: 'n' }, signature: 's' },
			solution: { counter: 1, derivedKey: 'ab', time: 1 }
		});
	});

	it('signs in without one when no challenge can be had', async () => {
		h.fetchChallenge.mockRejectedValue(new Error('404'));
		const data = new FormData();
		const after = await submit(data);
		expect(after).toBeTypeOf('function');
		expect(data.has('captcha')).toBe(false);
	});

	it.each(['failure', 'error'])('takes a new challenge after a %s', async (type) => {
		focus();
		await finish(await submit(), type);
		expect(h.fetchChallenge).toHaveBeenCalledTimes(2);
	});

	it('takes none after a sign-in that worked', async () => {
		focus();
		await finish(await submit(), 'redirect');
		expect(h.fetchChallenge).toHaveBeenCalledTimes(1);
	});

	it('says it is checking, in a live region, only while the submit waits', async () => {
		let solved!: (s: unknown) => void;
		h.solve.mockReturnValue(new Promise((resolve) => (solved = resolve)));
		focus();
		expect(target.textContent).not.toContain(WAITING);
		const pending = submit();
		await vi.waitFor(() => expect(target.textContent).toContain(WAITING));
		const region = [...target.querySelectorAll('[role="status"]')].find((r) =>
			r.textContent?.includes(WAITING)
		);
		expect(region).toBeDefined();
		solved(null);
		await pending;
		flushSync();
		expect(target.textContent).not.toContain(WAITING);
	});

	/** The card again, showing Go's refusal for want of a solution. */
	const refused = () => {
		unmount(component!);
		target.replaceChildren();
		component = mount(SigninForm, {
			target,
			props: { form: signinFormData({ formErrorKey: 'errors.code.captcha_required' }) }
		});
		flushSync();
	};

	/** A submit that Go answers the same way, so the card shows what the action returned. */
	const answerRefused = async () => {
		const after = await submit();
		const data = { formErrorKey: 'errors.code.captcha_required' };
		await after!({ result: { type: 'failure', data }, update: () => Promise.resolve() });
		flushSync();
	};

	it.each([
		['a challenge that could not be loaded', new ApiError(502), 'could not be loaded'],
		['too many requests', new RateLimitError(30), 'Try again in 30 seconds'],
		[
			'no captcha on offer',
			Object.assign(new ApiError(404), { code: 'captcha_not_configured' }),
			'Make sure JavaScript is on'
		]
	])('says the right line for %s', async (_name, error, said) => {
		h.fetchChallenge.mockRejectedValue(error);
		refused();
		await answerRefused();
		expect(target.querySelector('[role="alert"]')?.textContent).toContain(said);
	});

	it('says the browser could not finish when the solver fails', async () => {
		h.solve.mockRejectedValue(new Error('no crypto.subtle'));
		refused();
		await answerRefused();
		expect(target.querySelector('[role="alert"]')?.textContent).toContain('could not finish');
	});

	it('stops the workers and posts nothing when the person leaves during the wait', async () => {
		let solved!: (s: unknown) => void;
		h.solve.mockReturnValue(new Promise((resolve) => (solved = resolve)));
		focus();
		const cancel = vi.fn();
		const pending = submit(new FormData(), cancel);
		await vi.waitFor(() => expect(h.solve).toHaveBeenCalled());
		const controller = h.solve.mock.calls[0]![1] as AbortController;
		unmount(component!);
		component = undefined;
		expect(controller.signal.aborted).toBe(true);
		solved(null);
		await pending;
		// Kit posts nothing once the submit callback has called cancel
		expect(cancel).toHaveBeenCalled();
	});
});
