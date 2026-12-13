/**
 * The settling poll, shared by every thing that ends by event: a leaver's hand-over, a consignment note being
 * dispatched, a goods receipt waiting on stock (design X4E §10). While the thing is still moving its detail is read
 * again, less often each time; when a read finds another status the lists (and whatever the change moved) are marked
 * stale. No fetch here: the caller's `read` is its gateway call.
 */
import type { QueryClient, QueryKey } from '@tanstack/svelte-query';

const POLL_FIRST_MS = 2000;
const POLL_MAX_MS = 30_000;
const POLL_CAP = 20;

/**
 * How long to wait before reading a moving thing again: 2 s, then half as long again each time, at most 30 s, and
 * never after 20 reads (a page left open stops asking). Nothing to wait for once it has settled.
 */
export function settlingPollDelay(moving: boolean, reads: number): number | false {
	if (!moving || reads >= POLL_CAP) return false;
	return Math.min(POLL_FIRST_MS * 1.5 ** Math.max(reads - 1, 0), POLL_MAX_MS);
}

/**
 * A detail read that notices the status change: the `queryFn` compares the cached status with the fresh one and calls
 * `onSettle(qc, fresh)` when they differ. The first read (nothing cached) never settles.
 */
export function settlingDetailOptions<T>({
	qc,
	queryKey,
	read,
	statusOf,
	onSettle
}: {
	qc: QueryClient;
	queryKey: QueryKey;
	read: (signal: AbortSignal) => Promise<T>;
	statusOf: (value: T) => string | undefined;
	onSettle: (qc: QueryClient, fresh: T) => void;
}) {
	return {
		queryKey,
		queryFn: async ({ signal }: { signal: AbortSignal }): Promise<T> => {
			const cached = qc.getQueryData<T>(queryKey);
			const before = cached === undefined ? undefined : statusOf(cached);
			const fresh = await read(signal);
			if (before !== undefined && statusOf(fresh) !== before) onSettle(qc, fresh);
			return fresh;
		}
	};
}
