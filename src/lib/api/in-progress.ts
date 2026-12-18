/**
 * A money write answered 409 `idempotency.in_progress`: the same command id is still being carried out by an earlier
 * request (Go waits up to 12 s for it, then says so with `Retry-After`). The answer to ask for is the first one's, so the
 * call is made again with the SAME id after the pause Go named, a few times at most; anything else is the caller's.
 */
import { ConflictError } from './errors.ts';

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
