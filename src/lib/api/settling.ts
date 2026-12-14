/**
 * The settling poll, shared by every thing that ends by event: a leaver's hand-over, a consignment note being
 * dispatched, a goods receipt waiting on stock (design X4E §10). While the thing is still moving its detail is read
 * again, less often each time; when a read finds another status the lists (and whatever the change moved) are marked
 * stale. No fetch here: the caller's `read` is its gateway call.
 *
 * The read budget (20) counts from when the thing last started moving: the status changed into moving, or a write
 * from outside the poll put a fresh copy in the cache (the answer of a send or a Try again), or invalidated the entry
 * so that the poll's next read is the re-read of one (a send answered 204). It never counts the writes themselves and
 * never the entry's earlier life, so a page left open for an hour still watches a re-send in
 * full.
 */
import {
	createQuery,
	useQueryClient,
	type QueryClient,
	type QueryKey
} from '@tanstack/svelte-query';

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
 * One query entry's poll book. The entry is the per-request cache's own object, so the book lives and dies with it
 * (a WeakMap, never shared between requests).
 */
interface Book {
	/** Reads made since the thing last started moving. */
	reads: number;
	/** Reads ever made by the queryFn, and as many as the last `refetchInterval` call had seen. */
	made: number;
	seenMade: number;
	/** `dataUpdateCount` at the last `refetchInterval` call. */
	updates: number;
	moving: boolean;
	/** A read ran on an invalidated entry: someone else changed it, so this read starts the count again. */
	restart: boolean;
}
const books = new WeakMap<object, Book>();
const bookOf = (query: object, updates: number): Book => {
	let book = books.get(query);
	if (!book) {
		book = { reads: 0, made: 0, seenMade: 0, updates, moving: false, restart: false };
		books.set(query, book);
	}
	return book;
};

/**
 * A detail read that notices the status change: the `queryFn` compares the cached status with the fresh one and calls
 * `onSettle(qc, fresh)` when they differ. The first read (nothing cached) never settles. Each read is counted for
 * `settlingRefetch`.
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
			const query = qc.getQueryCache().find({ queryKey, exact: true });
			// `success` only: an invalidated entry that last failed is not a change someone made
			const invalidated = query?.state.isInvalidated === true && query.state.status === 'success';
			const fresh = await read(signal);
			// an entry removed during the read has nothing to count on
			if (query) {
				const book = bookOf(query, query.state.dataUpdateCount);
				book.made++;
				if (invalidated) book.restart = true;
			}
			if (before !== undefined && statusOf(fresh) !== before) onSettle(qc, fresh);
			return fresh;
		}
	};
}

/**
 * The `refetchInterval` of a settling detail: `settlingPollDelay` over the reads since the thing last started moving.
 * A write that is not a read (the answer of a send or a Try again, put in the cache by `writes`), a re-read of an
 * invalidated entry (the 204 of one) and the status changing into moving each start the count again.
 */
export function settlingRefetch<T>(isMoving: (value: T | undefined) => boolean) {
	return (query: { state: { data?: T; dataUpdateCount: number } }): number | false => {
		const { dataUpdateCount } = query.state;
		const book = bookOf(query, dataUpdateCount);
		const pending = book.made - book.seenMade;
		const wrote = dataUpdateCount - book.updates > pending;
		book.reads += pending;
		book.seenMade = book.made;
		book.updates = dataUpdateCount;
		const moving = isMoving(query.state.data);
		const restart = book.restart;
		book.restart = false;
		if (wrote || restart) book.reads = 0;
		else if (moving && !book.moving) book.reads = pending;
		book.moving = moving;
		return settlingPollDelay(moving, book.reads);
	};
}

/**
 * The detail query of a thing that settles by event (a consignment note, a goods receipt, a return): read by its id
 * (nothing without one), asked again while `isMoving`, and a read that finds another status calls `onSettle`. The one
 * place the detail read, its poll budget and its settle are wired together.
 */
export function createSettlingQuery<T>({
	getId,
	queryKey,
	read,
	statusOf,
	isMoving,
	onSettle,
	staleTime,
	poll = true
}: {
	getId: () => string;
	queryKey: (id: string) => QueryKey;
	read: (id: string, signal: AbortSignal) => Promise<T>;
	statusOf: (value: T) => string | undefined;
	isMoving: (value: T | undefined) => boolean;
	onSettle: (qc: QueryClient, fresh: T) => void;
	/** a view that must read fresh on every open (a sheet over a row) sets 0 */
	staleTime?: number;
	/** `false`: read and settle like any detail, but never ask again by itself (a sheet that follows the member) */
	poll?: boolean;
}) {
	const qc = useQueryClient();
	const refetchInterval = settlingRefetch<T>(isMoving);
	return createQuery(() => {
		const id = getId();
		return {
			...settlingDetailOptions<T>({
				qc,
				queryKey: queryKey(id),
				read: (signal) => read(id, signal),
				statusOf,
				onSettle
			}),
			enabled: Boolean(id),
			...(poll && { refetchInterval }),
			...(staleTime !== undefined && { staleTime })
		};
	});
}
