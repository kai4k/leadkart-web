/**
 * Try again and dismiss on a step that waits for an event (a receipt's token, an order's cancellation or stock release, a
 * receipt cancel's order step): Go answers 409 `not_pending` when nothing waits any more, because the event arrived
 * meanwhile. That is not a failure: what was asked for is done. The answer is nothing (`null`), so the caller reads the
 * record again, and the screen shows the step as done with no error.
 */
import { ConflictError } from './api-errors.ts';

const NOT_PENDING = 'not_pending';

export async function orAlreadyDone<T>(call: () => Promise<T | null>): Promise<T | null> {
	try {
		return await call();
	} catch (err) {
		if (err instanceof ConflictError && err.code === NOT_PENDING) return null;
		throw err;
	}
}
