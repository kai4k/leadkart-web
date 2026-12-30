/**
 * A money write answered 409 `idempotency.in_progress`: the same command id is still being carried out by an earlier
 * request (Go waits up to 12 s for it, then says so with `Retry-After`). The answer to ask for is the first one's, so the
 * call is made again with the SAME id after the pause Go named, a few times at most; anything else is the caller's.
 *
 * The BFF gives up on one upstream call after `UPSTREAM_TIMEOUT_MS` (10 s, `timeouts.ts`), sooner than Go's 12 s wait:
 * a request that waited that long surfaces as the BFF's own 504, not as this 409. That is the same command id asked
 * again on the person's next press (the id is kept until the write answers), so the money is still recorded once.
 */
import { ConflictError } from './api-errors.ts';

const IN_PROGRESS = 'idempotency.in_progress';
/** How many more times the same command is asked for. */
const AGAIN = 3;
const WAIT_MIN_S = 1;
const WAIT_MAX_S = 5;

const pause = (seconds: number) => new Promise<void>((done) => setTimeout(done, seconds * 1000));

export async function whileInProgress<T>(call: () => Promise<T>): Promise<T> {
	for (let asked = 0; ; asked++) {
		try {
			return await call();
		} catch (err) {
			if (!(err instanceof ConflictError) || err.code !== IN_PROGRESS || asked >= AGAIN) throw err;
			await pause(Math.min(WAIT_MAX_S, Math.max(WAIT_MIN_S, err.retryAfterSeconds ?? WAIT_MIN_S)));
		}
	}
}
