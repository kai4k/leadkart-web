/**
 * The server-rendered first screen's breaker (`first-screen.ts`): when Go is slow, every page would wait the whole
 * read budget and then the browser would make the same reads again, twice the load on exactly the overloaded path.
 * After `threshold` loads in a row whose reads ran out of time, a load reads nothing (the page renders its loading
 * state and the browser reads, as before the first screen was server-rendered) for `coolOffMs`; then one load tries,
 * and the others wait for its verdict: in time closes it, out of time opens it for another cool-off.
 *
 * Per process, by design: it holds three numbers and no user data, and each server instance judges the Go it sees.
 */
type SeedVerdict = 'ok' | 'timeout' | 'none';

interface SeedBreaker {
	readonly threshold: number;
	readonly coolOffMs: number;
	/** Whether this load may read; false while open, and for all but one load after the cool-off. */
	allow(): boolean;
	/** The verdict of a load `allow` let through; `none` when it had nothing to read (no verdict on Go). */
	record(verdict: SeedVerdict): void;
	reset(): void;
}

interface SeedBreakerOptions {
	threshold: number;
	coolOffMs: number;
	now?: () => number;
	onOpen?: (threshold: number, coolOffMs: number) => void;
}

export function createSeedBreaker({
	threshold,
	coolOffMs,
	now = () => Date.now(),
	onOpen
}: SeedBreakerOptions): SeedBreaker {
	let timeouts = 0;
	let openUntil: number | null = null;
	let probing = false;

	const open = () => {
		openUntil = now() + coolOffMs;
		probing = false;
		onOpen?.(threshold, coolOffMs);
	};

	return {
		threshold,
		coolOffMs,
		allow() {
			if (openUntil === null) return true;
			if (probing || now() < openUntil) return false;
			probing = true;
			return true;
		},
		record(verdict) {
			if (verdict === 'none') {
				probing = false;
				return;
			}
			if (verdict === 'ok') {
				timeouts = 0;
				openUntil = null;
				probing = false;
				return;
			}
			if (probing) return open();
			timeouts += 1;
			if (openUntil === null && timeouts >= threshold) open();
		},
		reset() {
			timeouts = 0;
			openUntil = null;
			probing = false;
		}
	};
}

/** Loads in a row that ran out of time before the reads go off. */
const SEED_TIMEOUTS_TO_OPEN = 3;
/** How long the reads stay off before one load tries again. */
const SEED_COOL_OFF_MS = 30_000;

/** The process's breaker (the server's; a browser only ever replays). */
export const seedBreaker = createSeedBreaker({
	threshold: SEED_TIMEOUTS_TO_OPEN,
	coolOffMs: SEED_COOL_OFF_MS,
	onOpen: (threshold, coolOffMs) =>
		console.warn(
			`[first-screen] ${threshold} loads in a row ran out of time: server-rendered reads are off for ${coolOffMs / 1000} s`
		)
});
