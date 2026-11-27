/**
 * createActionWait: the wait an auth form action asks for (a lockout, too many requests, a busy service), shared by
 * sign-in and forgot-password. The action passes Go's `Retry-After` as `retryAfterSeconds`; this counts it down,
 * says it in the line that counts seconds while it runs, "You can try again now" when it ran out, and the plain line
 * when Go sent no usable number. Nothing is ever retried on its own.
 *
 * Without JavaScript nothing counts and nothing would turn the button back on, so the button is held off only once
 * the page runs (`blocks`); the first paint already says the server's number in words.
 *
 * Svelte canon: a factory called in component setup (it holds a countdown and one `onMount`).
 */
import { onMount, untrack } from 'svelte';
import type { ActionFormResult } from '#lib/components/form/index.ts';
import { createCountdown } from '#lib/hooks/index.ts';

/** What a waiting answer carries beside the failure (`failForm`'s extra). */
export type WaitExtras = { retryAfterSeconds: number };

/** The seconds Go asked to wait, when it said a real number (never zero, negative or NaN). */
export const waitOf = (seconds: unknown): number =>
	typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 0;

/** The lines that count seconds, each with the plain line it gives way to when Go sent no usable number. */
const WAIT_LINES: ReadonlyMap<string, string> = new Map([
	['auth.errors.accountLocked', 'auth.signin.lockedLater'],
	['auth.errors.rateLimitedWait', 'auth.errors.rateLimited'],
	['auth.errors.serviceBusyWait', 'errors.code.service_busy']
]);

export function createActionWait(initial: () => ActionFormResult<WaitExtras> | null | undefined) {
	// a first paint (no JavaScript yet, or a native POST) already shows the server's number: seeded from the form
	const countdown = createCountdown(untrack(() => waitOf(initial()?.retryAfterSeconds)));
	let running = $state(false);
	onMount(() => {
		running = true;
	});

	return {
		/** Whole seconds left (the banner's `{seconds}`). */
		get remaining(): number {
			return countdown.remaining;
		},
		/** The submit button is off while the wait counts, and only where something counts it. */
		get blocks(): boolean {
			return running && countdown.remaining > 0;
		},
		/**
		 * A new answer (a failure's data, or the form prop): a waiting one starts (or restarts) the countdown, any
		 * other ends it.
		 */
		restart(answer: { retryAfterSeconds?: unknown } | null | undefined): void {
			countdown.start(waitOf(answer?.retryAfterSeconds));
		},
		/** The answer as the form shows it: a waiting line counts its seconds, then says "try again now". */
		shown<R extends ActionFormResult>(form: R | null | undefined): R | null | undefined {
			const plain = form?.formErrorKey ? WAIT_LINES.get(form.formErrorKey) : undefined;
			if (!form || plain === undefined || countdown.remaining > 0) return form;
			return { ...form, formErrorKey: countdown.elapsed ? 'auth.signin.canRetryNow' : plain };
		}
	};
}
