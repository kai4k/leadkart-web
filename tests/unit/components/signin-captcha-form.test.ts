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
}) => Promise<After>;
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

import SigninForm from '#lib/features/auth/components/SigninForm.svelte';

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
const submit = (formData = new FormData()) =>
	(h.submit as Submit)({ formElement: form(), formData, cancel: vi.fn() });
const finish = async (after: After, type: string) => {
	await after({ result: { type, data: {} }, update: () => Promise.resolve() });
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
});
