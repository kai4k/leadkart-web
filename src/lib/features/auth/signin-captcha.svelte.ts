/**
 * The sign-in form's captcha (ADR 0093). A challenge is fetched when the person first touches the form, solved
 * while they type, and used once. The page cannot know whether Go requires it, so nothing here ever blocks a
 * sign-in: without a solution the form is sent as it is and Go decides. What went wrong is kept, and said only
 * when Go then answers that it required one (`explain`).
 */
import { goCodeKey } from '#lib/api/code-copy.ts';
import { ApiError, RateLimitError } from '#lib/api/errors.ts';
import { fetchLoginChallenge } from './api';
import { encodeCaptcha, solveInWorkers } from './captcha-solver';

/** Go gives a challenge 5 minutes; one near that age is replaced rather than sent. */
const FRESH_MS = 4.5 * 60_000;
/** A wait shorter than this needs no words. */
const NOTICE_AFTER_MS = 300;
/** The longest a submit is held. */
const DEADLINE_MS = 10_000;
/** How long a refused fetch is not repeated when Go named no number. */
const BACK_OFF_MS = 60_000;

/** Why a submit went without a solution. */
export type CaptchaProblem =
	{ reason: 'unavailable' | 'unsolved' } | { reason: 'rate_limited'; retryAfterSeconds?: number };

export interface CaptchaResult {
	payload?: string;
	/** Absent with no payload: Go issues no challenge. */
	problem?: CaptchaProblem;
}

interface Attempt {
	readonly at: number;
	readonly controller: AbortController;
	failed: boolean;
	solving: boolean;
	result: Promise<CaptchaResult>;
}

/** The answer of the form that says Go wanted a solution and got none. */
const REQUIRED_KEY = goCodeKey('captcha_required');

export interface SignInCaptcha {
	/** A submit is waiting for the solution. */
	readonly waiting: boolean;
	/** Start on a challenge unless one is already in hand. */
	prepare(): void;
	/** The solution for this submit, or why there is none. Never rejects, never takes over ten seconds. */
	take(): Promise<CaptchaResult>;
	/** After a refused sign-in: the challenge in hand is spent. */
	renew(): void;
	/** The form is gone: stop the workers. */
	dispose(): void;
	/** The form's answer, with Go's "captcha required" line replaced by what went wrong on this side. */
	explain<R extends object>(answer: R | null | undefined): R | null | undefined;
}

export function createSignInCaptcha({
	fetchChallenge = fetchLoginChallenge,
	solve = solveInWorkers,
	now = Date.now
} = {}): SignInCaptcha {
	let waiting = $state(false);
	let problem = $state.raw<CaptchaProblem>();
	let current: Attempt | undefined;
	let taken: Attempt | undefined;
	// Go last said it has no captcha key: nothing is fetched ahead of a submit, which still asks
	let off = false;
	let disposed = false;
	let blocked: { until: number; counted: boolean } | undefined;

	const stale = (attempt: Attempt) => now() - attempt.at >= FRESH_MS;

	const rateLimited = (until: number, counted: boolean): CaptchaResult => ({
		problem: counted
			? { reason: 'rate_limited', retryAfterSeconds: Math.ceil((until - now()) / 1000) }
			: { reason: 'rate_limited' }
	});

	function refused(err: unknown): CaptchaResult {
		off = err instanceof ApiError && err.code === 'captcha_not_configured';
		if (off) return {};
		if (!(err instanceof RateLimitError)) return { problem: { reason: 'unavailable' } };
		const seconds = err.retryAfterSeconds;
		blocked = {
			until: now() + (seconds === undefined ? BACK_OFF_MS : seconds * 1000),
			counted: seconds !== undefined
		};
		return rateLimited(blocked.until, blocked.counted);
	}

	async function obtain(attempt: Attempt): Promise<CaptchaResult> {
		if (blocked && now() < blocked.until) return rateLimited(blocked.until, blocked.counted);
		let challenge;
		try {
			challenge = await fetchChallenge();
		} catch (err) {
			return refused(err);
		}
		off = false;
		// given up on while it was on the way
		if (attempt.controller.signal.aborted) return {};
		attempt.solving = true;
		try {
			const solution = await solve(challenge, attempt.controller);
			if (solution) return { payload: encodeCaptcha(challenge, solution) };
		} catch {
			// a worker that would not start, or no crypto.subtle
		}
		return { problem: { reason: 'unsolved' } };
	}

	function start(): Attempt {
		current?.controller.abort();
		const attempt: Attempt = {
			at: now(),
			controller: new AbortController(),
			failed: false,
			solving: false,
			result: Promise.resolve({})
		};
		attempt.result = obtain(attempt).then((result) => {
			attempt.failed = result.payload === undefined;
			return result;
		});
		current = attempt;
		return attempt;
	}

	return {
		get waiting() {
			return waiting;
		},
		prepare() {
			// a failed attempt is not repeated on every focus; the submit tries again
			if (!off && (!current || stale(current))) start();
		},
		async take() {
			const attempt = current && !current.failed && !stale(current) ? current : start();
			current = undefined;
			taken = attempt;
			const notice = setTimeout(() => (waiting = true), NOTICE_AFTER_MS);
			let deadline: ReturnType<typeof setTimeout> | undefined;
			const late = new Promise<CaptchaResult>((resolve) => {
				deadline = setTimeout(() => {
					attempt.controller.abort();
					resolve({ problem: { reason: attempt.solving ? 'unsolved' : 'unavailable' } });
				}, DEADLINE_MS);
			});
			try {
				const result = await Promise.race([attempt.result, late]);
				problem = result.problem;
				return result;
			} finally {
				clearTimeout(notice);
				clearTimeout(deadline);
				waiting = false;
			}
		},
		renew() {
			if (!off && !disposed) start();
		},
		dispose() {
			disposed = true;
			current?.controller.abort();
			taken?.controller.abort();
		},
		explain<R extends object>(answer: R | null | undefined) {
			if (!problem || !answer || !('formErrorKey' in answer)) return answer;
			if (answer.formErrorKey !== REQUIRED_KEY) return answer;
			if (problem.reason === 'rate_limited') {
				const { retryAfterSeconds } = problem;
				return { ...answer, formErrorKey: 'auth.errors.rateLimitedWait', retryAfterSeconds };
			}
			const formErrorKey =
				problem.reason === 'unavailable'
					? 'auth.signin.captchaUnavailable'
					: 'auth.signin.captchaUnsolved';
			return { ...answer, formErrorKey };
		}
	};
}
