/** createSignInCaptcha: when a challenge is fetched, what a submit waits for, and that a failure never blocks it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignInCaptcha } from '#lib/features/auth/signin-captcha.svelte.ts';

const challenge = (nonce: string) => ({ parameters: { nonce }, signature: 's' });
const solution = { counter: 1, derivedKey: 'ab', time: 1 };
const nonceOf = (payload: string | undefined) =>
	(JSON.parse(atob(payload!)) as { challenge: ReturnType<typeof challenge> }).challenge.parameters
		.nonce;

function setup() {
	let issued = 0;
	const fetchChallenge = vi.fn(() => Promise.resolve(challenge(`n${++issued}`) as never));
	const solve = vi.fn(() => Promise.resolve(solution as never));
	return { fetchChallenge, solve, captcha: createSignInCaptcha({ fetchChallenge, solve }) };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createSignInCaptcha', () => {
	it('fetches nothing until asked, then one challenge however often the form is focused', () => {
		const { fetchChallenge, captcha } = setup();
		expect(fetchChallenge).not.toHaveBeenCalled();
		captcha.prepare();
		captcha.prepare();
		expect(fetchChallenge).toHaveBeenCalledTimes(1);
	});

	it('hands the prepared solution to the submit, and each solution once', async () => {
		const { captcha } = setup();
		captcha.prepare();
		expect(nonceOf(await captcha.take())).toBe('n1');
		expect(nonceOf(await captcha.take())).toBe('n2');
	});

	it('takes a new challenge after renew (a refused sign-in)', async () => {
		const { captcha, fetchChallenge } = setup();
		captcha.prepare();
		captcha.renew();
		expect(fetchChallenge).toHaveBeenCalledTimes(2);
		expect(nonceOf(await captcha.take())).toBe('n2');
	});

	it('replaces a solution that is near the five minutes', async () => {
		const { captcha } = setup();
		captcha.prepare();
		await vi.advanceTimersByTimeAsync(4 * 60_000 + 31_000);
		expect(nonceOf(await captcha.take())).toBe('n2');
	});

	it('says it is waiting only when a submit has to wait', async () => {
		let solved!: (s: never) => void;
		const captcha = createSignInCaptcha({
			fetchChallenge: () => Promise.resolve(challenge('n') as never),
			solve: () => new Promise((resolve) => (solved = resolve))
		});
		captcha.prepare();
		await vi.advanceTimersByTimeAsync(2000);
		expect(captcha.waiting).toBe(false);
		const taken = captcha.take();
		expect(captcha.waiting).toBe(false);
		await vi.advanceTimersByTimeAsync(400);
		expect(captcha.waiting).toBe(true);
		solved(solution as never);
		expect(await taken).toBeDefined();
		expect(captcha.waiting).toBe(false);
	});

	it('gives the submit nothing, without throwing, when no challenge can be had; the next try asks again', async () => {
		const fetchChallenge = vi.fn(() => Promise.reject(new Error('404 captcha_not_configured')));
		const captcha = createSignInCaptcha({ fetchChallenge, solve: vi.fn() });
		captcha.prepare();
		await vi.advanceTimersByTimeAsync(0);
		// focusing again does not hammer a route that said no
		captcha.prepare();
		expect(fetchChallenge).toHaveBeenCalledTimes(1);
		await expect(captcha.take()).resolves.toBeUndefined();
		expect(fetchChallenge).toHaveBeenCalledTimes(2);
	});

	it('gives nothing when the solver finds nothing or breaks', async () => {
		for (const solve of [() => Promise.resolve(null), () => Promise.reject(new Error('worker'))]) {
			const captcha = createSignInCaptcha({
				fetchChallenge: () => Promise.resolve(challenge('n') as never),
				solve: solve as never
			});
			await expect(captcha.take()).resolves.toBeUndefined();
		}
	});
});
