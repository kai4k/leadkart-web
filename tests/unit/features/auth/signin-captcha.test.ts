/** createSignInCaptcha: when a challenge is fetched, what a submit waits for, and that a failure never blocks it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CaptchaChallenge } from '#lib/api/generated/openapi-zod.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { createSignInCaptcha } from '#lib/features/auth/signin-captcha.svelte.ts';
import { ApiError, RateLimitError } from '#lib/api/api-errors.ts';
import { goCodeKey } from '#lib/api/code-copy.ts';

const challenge = (nonce: string) =>
	fake(CaptchaChallenge, { parameters: { nonce }, signature: 's' });
const solution = { counter: 1, derivedKey: 'ab', time: 1 };
const nonceOf = (payload: string | undefined) =>
	(JSON.parse(atob(payload!)) as { challenge: ReturnType<typeof challenge> }).challenge.parameters
		.nonce;

function setup() {
	let issued = 0;
	const fetchChallenge = vi.fn(() => Promise.resolve(challenge(`n${++issued}`)));
	const solve = vi.fn(() => Promise.resolve(solution));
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
		expect(nonceOf((await captcha.take()).payload)).toBe('n1');
		expect(nonceOf((await captcha.take()).payload)).toBe('n2');
	});

	it('takes a new challenge after renew (a refused sign-in)', async () => {
		const { captcha, fetchChallenge } = setup();
		captcha.prepare();
		captcha.renew();
		expect(fetchChallenge).toHaveBeenCalledTimes(2);
		expect(nonceOf((await captcha.take()).payload)).toBe('n2');
	});

	it('replaces a solution that is near the five minutes', async () => {
		const { captcha } = setup();
		captcha.prepare();
		await vi.advanceTimersByTimeAsync(4 * 60_000 + 31_000);
		expect(nonceOf((await captcha.take()).payload)).toBe('n2');
	});

	it('says it is waiting only when a submit has to wait', async () => {
		let solved!: (s: typeof solution | null) => void;
		const captcha = createSignInCaptcha({
			fetchChallenge: () => Promise.resolve(challenge('n')),
			solve: () => new Promise((resolve) => (solved = resolve))
		});
		captcha.prepare();
		await vi.advanceTimersByTimeAsync(2000);
		expect(captcha.waiting).toBe(false);
		const taken = captcha.take();
		expect(captcha.waiting).toBe(false);
		await vi.advanceTimersByTimeAsync(400);
		expect(captcha.waiting).toBe(true);
		solved(solution);
		expect((await taken).payload).toBeDefined();
		expect(captcha.waiting).toBe(false);
	});

	const notConfigured = () => Object.assign(new ApiError(404), { code: 'captcha_not_configured' });
	const failing = (error: unknown) => {
		const fetchChallenge = vi.fn(() => Promise.reject(error as Error));
		return { fetchChallenge, captcha: createSignInCaptcha({ fetchChallenge, solve: vi.fn() }) };
	};

	it('says nothing when Go has no captcha, and asks once per try, not again ahead of it', async () => {
		const { fetchChallenge, captcha } = failing(notConfigured());
		captcha.prepare();
		await vi.advanceTimersByTimeAsync(0);
		// focusing again does not hammer a route that said no
		captcha.prepare();
		expect(fetchChallenge).toHaveBeenCalledTimes(1);
		await expect(captcha.take()).resolves.toEqual({});
		expect(fetchChallenge).toHaveBeenCalledTimes(2);
		captcha.renew();
		captcha.prepare();
		expect(fetchChallenge).toHaveBeenCalledTimes(2);
	});

	it('solves as soon as Go starts issuing after saying it had none', async () => {
		const { captcha, fetchChallenge } = setup();
		fetchChallenge.mockRejectedValueOnce(notConfigured());
		captcha.prepare();
		await vi.advanceTimersByTimeAsync(0);
		expect(nonceOf((await captcha.take()).payload)).toBe('n1');
		// and fetches ahead again
		captcha.renew();
		expect(fetchChallenge).toHaveBeenCalledTimes(3);
	});

	it.each([
		['a 502', new ApiError(502)],
		['a timeout', new Error('timeout')]
	])('names %s as unavailable; the next try asks again', async (_name, error) => {
		const { captcha, fetchChallenge } = failing(error);
		await expect(captcha.take()).resolves.toEqual({ problem: { reason: 'unavailable' } });
		await captcha.take();
		expect(fetchChallenge).toHaveBeenCalledTimes(2);
	});

	it('backs off for as long as a 429 says, counting the wait down', async () => {
		const { captcha, fetchChallenge } = failing(new RateLimitError(30));
		await expect(captcha.take()).resolves.toEqual({
			problem: { reason: 'rate_limited', retryAfterSeconds: 30 }
		});
		captcha.renew();
		await vi.advanceTimersByTimeAsync(10_000);
		await expect(captcha.take()).resolves.toEqual({
			problem: { reason: 'rate_limited', retryAfterSeconds: 20 }
		});
		expect(fetchChallenge).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(20_000);
		await captcha.take();
		expect(fetchChallenge).toHaveBeenCalledTimes(2);
	});

	it('backs off after a 429 without a number, and claims none', async () => {
		const { captcha, fetchChallenge } = failing(new RateLimitError());
		await captcha.take();
		await expect(captcha.take()).resolves.toEqual({ problem: { reason: 'rate_limited' } });
		expect(fetchChallenge).toHaveBeenCalledTimes(1);
	});

	it('names a solver that finds nothing or breaks as unsolved', async () => {
		for (const solve of [() => Promise.resolve(null), () => Promise.reject(new Error('worker'))]) {
			const captcha = createSignInCaptcha({
				fetchChallenge: () => Promise.resolve(challenge('n')),
				solve
			});
			await expect(captcha.take()).resolves.toEqual({ problem: { reason: 'unsolved' } });
		}
	});

	const endless = () => {
		const controllers: AbortController[] = [];
		const solve = (_c: unknown, controller: AbortController) => {
			controllers.push(controller);
			return new Promise<null>(() => {});
		};
		let fetched = 0;
		const captcha = createSignInCaptcha({
			fetchChallenge: () => Promise.resolve(challenge(`n${++fetched}`)),
			solve
		});
		return { captcha, controllers };
	};

	it('holds a submit ten seconds at most, then stops the workers', async () => {
		const { captcha, controllers } = endless();
		const taken = captcha.take();
		await vi.advanceTimersByTimeAsync(9_900);
		expect(controllers[0]!.signal.aborted).toBe(false);
		await vi.advanceTimersByTimeAsync(200);
		await expect(taken).resolves.toEqual({ problem: { reason: 'unsolved' } });
		expect(controllers[0]!.signal.aborted).toBe(true);
		expect(captcha.waiting).toBe(false);
	});

	it('calls a challenge that does not arrive in time unavailable, and never solves it late', async () => {
		let arrive!: (c: ReturnType<typeof challenge>) => void;
		const solve = vi.fn();
		const captcha = createSignInCaptcha({
			fetchChallenge: () => new Promise((resolve) => (arrive = resolve)),
			solve
		});
		const taken = captcha.take();
		await vi.advanceTimersByTimeAsync(10_100);
		await expect(taken).resolves.toEqual({ problem: { reason: 'unavailable' } });
		arrive(challenge('n'));
		await vi.advanceTimersByTimeAsync(0);
		expect(solve).not.toHaveBeenCalled();
	});

	it('stops the old workers when a new attempt starts, and all of them on dispose', async () => {
		const { captcha, controllers } = endless();
		captcha.prepare();
		await vi.advanceTimersByTimeAsync(0);
		captcha.renew();
		await vi.advanceTimersByTimeAsync(0);
		expect(controllers.map((c) => c.signal.aborted)).toEqual([true, false]);
		void captcha.take();
		captcha.prepare();
		await vi.advanceTimersByTimeAsync(0);
		captcha.dispose();
		expect(controllers.map((c) => c.signal.aborted)).toEqual([true, true, true]);
	});

	it("explains Go's captcha_required with what went wrong here, and leaves other answers alone", async () => {
		const required = { formErrorKey: goCodeKey('captcha_required')!, values: {} };
		const cases = [
			[new ApiError(502), { formErrorKey: 'auth.signin.captchaUnavailable' }],
			[
				new RateLimitError(30),
				{ formErrorKey: 'auth.errors.rateLimitedWait', retryAfterSeconds: 30 }
			],
			// nothing went wrong on this side: Go's own line stands
			[notConfigured(), { formErrorKey: required.formErrorKey }]
		] as const;
		for (const [error, shown] of cases) {
			const { captcha } = failing(error);
			await captcha.take();
			expect(captcha.explain(required)).toEqual({ ...required, ...shown });
			const wrong = { formErrorKey: 'auth.errors.invalidCredentials' };
			expect(captcha.explain(wrong)).toBe(wrong);
			expect(captcha.explain(null)).toBeNull();
		}
		const unsolved = createSignInCaptcha({
			fetchChallenge: () => Promise.resolve(challenge('n')),
			solve: () => Promise.resolve(null)
		});
		await unsolved.take();
		expect(unsolved.explain(required)).toMatchObject({
			formErrorKey: 'auth.signin.captchaUnsolved'
		});
	});
});
