/**
 * createCountdown: a wait counted down in whole seconds (a sign-in lockout, a resend pause).
 *
 * The wait is a DEADLINE, not a count of ticks: a background tab throttles its timers (a tick may come minutes
 * late), so every tick and every return to the tab re-reads the clock. One interval at a time, however many times
 * `start` is called; the interval stops itself at zero and when the component goes away.
 *
 * Call it in component setup. `remaining` and `elapsed` are reactive getters; `elapsed` is true once a wait that
 * was running ran out (never for a wait that was never started), so a line can say "you can try again now" instead
 * of "0 seconds". A countdown seeded with `initial` starts when the component is on screen (not on the server).
 */
import { onDestroy, onMount } from 'svelte';

interface Countdown {
	/** Whole seconds left (0 when idle or finished). */
	readonly remaining: number;
	/** A running wait reached zero. */
	readonly elapsed: boolean;
	/** (Re)start with `seconds`; zero or less ends it with no `elapsed`. */
	start(seconds: number): void;
}

export function createCountdown(initial = 0): Countdown {
	let remaining = $state(initial);
	let elapsed = $state(false);
	let timer: ReturnType<typeof setInterval> | undefined;
	let deadline = 0;

	const stop = (): void => {
		clearInterval(timer);
		timer = undefined;
	};

	function refresh(): void {
		if (deadline === 0) return;
		remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
		if (remaining === 0) {
			stop();
			deadline = 0;
			elapsed = true;
		}
	}

	function start(seconds: number): void {
		stop();
		elapsed = false;
		remaining = Math.max(0, seconds);
		deadline = seconds > 0 ? Date.now() + seconds * 1000 : 0;
		if (seconds <= 0) return;
		timer = setInterval(refresh, 1000);
	}

	onMount(() => {
		start(remaining);
		document.addEventListener('visibilitychange', refresh);
		return () => document.removeEventListener('visibilitychange', refresh);
	});
	onDestroy(stop);

	return {
		get remaining() {
			return remaining;
		},
		get elapsed() {
			return elapsed;
		},
		start
	};
}
