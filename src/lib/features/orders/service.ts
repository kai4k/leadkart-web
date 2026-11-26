/**
 * Orchestration for the orders list: the one decision that is more than "call the gateway, set state".
 */
import { isApiError, NotFoundError } from '#lib/api/errors.ts';

/**
 * Why an order detail did not load. An order outside the caller's lead scope answers 404, exactly as one
 * that does not exist (ADR 0075): that is the not-found state, not an error. Anything else is a fault.
 */
export function orderDetailProblem(error: unknown): 'not_found' | 'failed' {
	return error instanceof NotFoundError ? 'not_found' : 'failed';
}

/**
 * Reads one page of the list. Go answers a cursor it cannot read (a stale one, from another list or another
 * build) with 400 `invalid_cursor`: the person did nothing wrong, so the list starts again from page one
 * (`restart`) and this page adds nothing (`empty`). Without a cursor there is none to blame, so the error stands.
 */
export async function loadOrdersPage<R>(
	read: () => Promise<R>,
	cursor: string | undefined,
	restart: () => void,
	empty: R
): Promise<R> {
	try {
		return await read();
	} catch (err) {
		if (cursor !== undefined && isApiError(err) && err.code === 'invalid_cursor') {
			restart();
			return empty;
		}
		throw err;
	}
}
