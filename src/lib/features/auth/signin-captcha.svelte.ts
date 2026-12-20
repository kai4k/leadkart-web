/**
 * The sign-in form's captcha (ADR 0093). A challenge is fetched when the person first touches the form, solved
 * while they type, and used once. The page cannot know whether Go requires it, so nothing here ever blocks a
 * sign-in: without a solution the form is sent as it is and Go decides.
 */
import { fetchLoginChallenge } from './api';
import { encodeCaptcha, solveInWorkers } from './captcha-solver';

/** Go gives a challenge 5 minutes; one near that age is replaced rather than sent. */
const FRESH_MS = 4.5 * 60_000;
/** A wait shorter than this needs no words. */
const NOTICE_AFTER_MS = 300;

interface Attempt {
	readonly at: number;
	failed: boolean;
	payload: Promise<string | undefined>;
}

export interface SignInCaptcha {
	/** A submit is waiting for the solution. */
	readonly waiting: boolean;
	/** Start on a challenge unless one is already in hand. */
	prepare(): void;
	/** The solution for this submit, or nothing when none can be had. Never rejects. */
	take(): Promise<string | undefined>;
	/** After a refused sign-in: the challenge in hand is spent. */
	renew(): void;
}

export function createSignInCaptcha({
	fetchChallenge = fetchLoginChallenge,
	solve = solveInWorkers,
	now = Date.now
} = {}): SignInCaptcha {
	let waiting = $state(false);
	let current: Attempt | undefined;

	const stale = (attempt: Attempt) => now() - attempt.at >= FRESH_MS;

	function start(): Attempt {
		const attempt: Attempt = { at: now(), failed: false, payload: Promise.resolve(undefined) };
		attempt.payload = (async () => {
			try {
				const challenge = await fetchChallenge();
				const solution = await solve(challenge);
				if (solution) return encodeCaptcha(challenge, solution);
			} catch {
				// no captcha on offer, or it could not be solved: the sign-in goes without
			}
			attempt.failed = true;
			return undefined;
		})();
		current = attempt;
		return attempt;
	}

	return {
		get waiting() {
			return waiting;
		},
		prepare() {
			// a failed attempt is not repeated on every focus; the submit tries again
			if (!current || stale(current)) start();
		},
		async take() {
			const attempt = current && !current.failed && !stale(current) ? current : start();
			current = undefined;
			const notice = setTimeout(() => (waiting = true), NOTICE_AFTER_MS);
			try {
				return await attempt.payload;
			} finally {
				clearTimeout(notice);
				waiting = false;
			}
		},
		renew() {
			start();
		}
	};
}
