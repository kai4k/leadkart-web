/**
 * `createInfiniteList` — typed wrapper around TanStack `createInfiniteQuery`
 * tied to an IntersectionObserver sentinel. Returns an object whose
 * `items` getter is the flattened page array; consumer renders `items`
 * and binds the `sentinelRef` to a `<div bind:this>` placed at the
 * bottom of the list. When the sentinel scrolls into view we call
 * `query.fetchNextPage()`. After each page lands the observer is rebuilt, so a sentinel that
 * is still in view fetches again, until the list ends, a cursor repeats (`nextPage`) or a page
 * comes back empty.
 *
 * Cursor-based pagination contract (leadkart-go):
 *   page shape = `{ items, has_more, next_cursor? }`
 *   queryFn receives `{ cursor }` derived from `getNextPageParam`.
 *
 * A cursor Go refuses (`400 invalid_cursor`: issued before a deploy, or for another sort; cursor v2, spec §4.3)
 * restarts the list from its first page, silently, once per list identity (key): the refused next page ends as an
 * empty last page (no error state) and the query is reset, so its first page is read again. A second refusal on the
 * same identity is the error state, until a page after the first lands or the identity changes.
 *
 * Svelte canon: a factory closing over `$state` (the sentinel ref).
 * The IntersectionObserver lifecycle is pinned to a `$effect` declared
 * INSIDE the factory body, which means the factory MUST be called from
 * a component-mounted context (a `.svelte` file or a function called
 * during a component setup). The `$effect` tears down + rebuilds the
 * observer whenever the sentinel ref changes, and Svelte's runtime
 * disconnects the observer on component teardown.
 */
import { createInfiniteQuery, type CreateInfiniteQueryResult } from '@tanstack/svelte-query';
import { ApiError } from '#lib/api/errors.ts';
import type { SeedListRead } from '#lib/api/first-screen.ts';
import { nextPageParam, stoppedEarly, type Page } from '#lib/api/pagination.ts';

export type InfiniteListState = 'pending' | 'error' | 'empty' | 'ready';

export interface InfiniteListOptions<T, M = unknown> {
	/**
	 * The read, as one piece: the key and the page read (a feature's `xRead(params)`, the one its first screen seeds),
	 * recomputed on every read so a change of params is a new key. `cursor` is the pageParam threaded by TanStack; a
	 * first page may carry `meta`; `client` is the query's own client (a read shared through the cache).
	 */
	read: () => SeedListRead<T, M>;
	/** Gate the query on a reactive predicate. Defaults to `() => true`. */
	enabled?: () => boolean;
	/**
	 * Whether the sentinel may keep auto-loading after this page landed. Defaults to "the page has items". A list
	 * the screen filters afterwards (rows it never shows) passes "the page has a row that shows": a page of hidden
	 * rows stops auto-loading, and the "Load more" button stays for a manual step.
	 */
	continuesAfter?: (lastPage: Page<T, M>) => boolean;
	/**
	 * IntersectionObserver root margin — bump for earlier prefetch. Defaults to the `--infinite-list-prefetch` token
	 * (tokens.css, in rem) as px from the root font size: a root margin takes only px or %, and no px is written here
	 * (check-no-px), so the next page is requested that far before the user reaches the sentinel.
	 */
	rootMargin?: string;
}

/**
 * Internal type alias for the TanStack handle. Exposed via the returned
 * `query` field so consumers can reach into `isFetching`, `isError`,
 * `data.pages`, etc. directly when the high-level wrapper isn't enough.
 */
export type InfiniteListQuery<T, M = unknown> = CreateInfiniteQueryResult<
	{ pages: Page<T, M>[]; pageParams: (string | undefined)[] },
	Error
>;

export interface InfiniteList<T, M = unknown> {
	readonly query: InfiniteListQuery<T, M>;
	/**
	 * What the first page carried beside its items (the status chips' counts): the last one known while another
	 * filter's first page loads, so the chips do not blink.
	 */
	readonly meta: M | undefined;
	sentinelRef: HTMLElement | null;
	/** The element the sentinel scrolls in (a table's scroll container); the viewport when null, so `rootMargin` prefetches. */
	rootRef: HTMLElement | null;
	readonly items: T[];
	readonly state: InfiniteListState;
	readonly error: string | null;
	readonly isFetching: boolean;
	readonly isFetchingNextPage: boolean;
	readonly hasNextPage: boolean;
	/** The cursor rule stopped on a repeated cursor: the list is incomplete, not finished. */
	readonly truncated: boolean;
}

/**
 * The `--infinite-list-prefetch` token (a rem length) in px, from the root font size: an IntersectionObserver reads
 * px or %, never rem. Without the token (no stylesheet) the margin is 0.
 */
function prefetchMargin(): string {
	const style = getComputedStyle(document.documentElement);
	const rem = parseFloat(style.getPropertyValue('--infinite-list-prefetch'));
	return Number.isFinite(rem) ? `${rem * parseFloat(style.fontSize)}px` : '0%';
}

const INVALID_CURSOR = 'invalid_cursor';

function refusedCursor(err: unknown): boolean {
	return err instanceof ApiError && err.code === INVALID_CURSOR;
}

export function createInfiniteList<T, M = unknown>(
	options: InfiniteListOptions<T, M>
): InfiniteList<T, M> {
	const enabled = options.enabled ?? (() => true);
	const rootMargin = () => options.rootMargin ?? prefetchMargin();
	const continuesAfter = options.continuesAfter ?? ((page: Page<T, M>) => page.items.length > 0);

	// The list identity (key: filters, sort, search) now read, and the identity that restarted on a refused cursor. One
	// restart per identity: the budget comes back only when a page AFTER the first lands (the restarted list reads on)
	// or the identity changes, never on the restarted first page itself, or a Go that refuses a different cursor each
	// time would restart the list at every scroll. Every cursor refused is kept too (refused again, it is an error).
	// Read only inside the read, never rendered, so plain values and a plain set
	let identity: string | undefined;
	let restartedIdentity: string | undefined;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const refusedCursors = new Set<string>();

	const query = createInfiniteQuery(() => {
		const read = options.read();
		const key = JSON.stringify(read.queryKey);
		if (key !== identity) {
			identity = key;
			restartedIdentity = undefined;
		}
		return {
			queryKey: read.queryKey,
			queryFn: async ({ pageParam, signal, client }) => {
				const cursor = pageParam as string | undefined;
				try {
					const page = await read.queryFn({ cursor, signal, client });
					if (cursor !== undefined && restartedIdentity === key) restartedIdentity = undefined;
					return page;
				} catch (err) {
					const at = `${key} ${cursor}`;
					if (
						cursor === undefined ||
						!refusedCursor(err) ||
						restartedIdentity === key ||
						refusedCursors.has(at)
					)
						throw err;
					restartedIdentity = key;
					refusedCursors.add(at);
					queueMicrotask(() => void client.resetQueries({ queryKey: read.queryKey, exact: true }));
					const last: Page<T, M> = { items: [], has_more: false };
					return last;
				}
			},
			initialPageParam: undefined as string | undefined,
			// The shared cursor rule: a cursor already requested (an echo, A -> B -> A) ends the list
			// instead of re-fetching the same page for as long as the sentinel stays in view.
			getNextPageParam: nextPageParam,
			enabled: enabled()
		};
	}) as InfiniteListQuery<T, M>;

	let sentinelRef = $state<HTMLElement | null>(null);
	let rootRef = $state<HTMLElement | null>(null);

	// the first page's meta, kept while the next key's first page loads
	const firstMeta = () => query.data?.pages[0]?.meta;
	let lastMeta = $state.raw<M | undefined>(undefined);
	$effect(() => {
		const meta = firstMeta();
		if (meta !== undefined) lastMeta = meta;
	});

	$effect(() => {
		const el = sentinelRef;
		const root = rootRef;
		if (!el) return;
		// Tracked on purpose: when a page lands a fresh observer reports whether the sentinel is
		// still in view (an observer only fires on a change, so without this a tall viewport stalls).
		void query.data?.pages.length;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					// An empty page earns no more auto-loading (the button stays for a manual retry).
					const lastPage = query.data?.pages.at(-1);
					if (lastPage && !continuesAfter(lastPage)) continue;
					if (entry.isIntersecting && query.hasNextPage && !query.isFetchingNextPage) {
						void query.fetchNextPage();
					}
				}
			},
			{ root, rootMargin: rootMargin() }
		);
		observer.observe(el);
		return () => observer.disconnect();
	});

	return {
		query,
		get meta() {
			return firstMeta() ?? lastMeta;
		},
		get sentinelRef() {
			return sentinelRef;
		},
		set sentinelRef(el: HTMLElement | null) {
			sentinelRef = el;
		},
		get rootRef() {
			return rootRef;
		},
		set rootRef(el: HTMLElement | null) {
			rootRef = el;
		},
		get items() {
			const pages = query.data?.pages ?? [];
			const out: T[] = [];
			for (const p of pages) {
				for (const it of p.items) out.push(it);
			}
			return out;
		},
		get state() {
			// a list switched off has asked nothing yet: that is "nothing to show", not a read that never ends
			if (query.isPending) return enabled() ? 'pending' : 'empty';
			if (query.isError) return 'error';
			if (this.items.length === 0) return 'empty';
			return 'ready';
		},
		get error() {
			return query.error?.message ?? null;
		},
		get isFetching() {
			return query.isFetching;
		},
		get isFetchingNextPage() {
			return query.isFetchingNextPage;
		},
		get hasNextPage() {
			return query.hasNextPage ?? false;
		},
		get truncated() {
			return stoppedEarly(query.data?.pages.at(-1), query.hasNextPage ?? false);
		}
	};
}
