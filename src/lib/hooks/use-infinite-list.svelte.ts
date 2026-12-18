/**
 * `createInfiniteList` — typed wrapper around TanStack `createInfiniteQuery`
 * tied to an IntersectionObserver sentinel. Returns an object whose
 * `items` getter is the flattened page array; consumer renders `items`
 * and binds the `sentinelRef` to a `<div bind:this>` placed at the
 * bottom of the list. When the sentinel scrolls into view we call
 * `query.fetchNextPage()`. After each page lands the observer is rebuilt, so a sentinel still in view fetches again,
 * until the list ends, a cursor repeats (`nextPage`) or a page comes back empty.
 *
 * Cursor-based pagination contract (leadkart-go):
 *   page shape = `{ items, has_more, next_cursor? }`
 *   queryFn receives `{ cursor }` derived from `getNextPageParam`.
 *
 * A cursor Go refuses (`400 invalid_cursor`: issued before a deploy, or for another sort; cursor v2, spec §4.3) restarts
 * the list from its first page, silently, once per list identity (key): the refused page ends as an empty last page and
 * the query is reset. A second refusal on the same identity is the error state, until a page after the first lands or
 * the identity changes. The rows stay on screen meanwhile, then the new first page replaces them (scroll to the top).
 *
 * A short page is searched past (`use-short-page-search.svelte.ts`: `searching`, `paused`, `keepSearching`).
 *
 * Svelte canon: a factory closing over `$state`; its `$effect`s (the observer, rebuilt when the sentinel ref changes and
 * disconnected on teardown) need a component setup context.
 */
import { createInfiniteQuery, type CreateInfiniteQueryResult } from '@tanstack/svelte-query';
import type { SeedListRead } from '#lib/api/first-screen.ts';
import { createRestartBudget, prefetchMargin, scrollToTop } from './infinite-list-support.ts';
import { createShortPageSearch, type ShortPageSearch } from './use-short-page-search.svelte.ts';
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
	/** Rows that make a full page: fewer than this, with more to come, is a short page to search past. Defaults to 20. */
	pageRows?: number;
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

export interface InfiniteList<T, M = unknown> extends ShortPageSearch {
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

export function createInfiniteList<T, M = unknown>(
	options: InfiniteListOptions<T, M>
): InfiniteList<T, M> {
	const enabled = options.enabled ?? (() => true);
	const rootMargin = () => options.rootMargin ?? prefetchMargin();
	const continuesAfter = options.continuesAfter ?? ((page: Page<T, M>) => page.items.length > 0);

	const budget = createRestartBudget();

	const query = createInfiniteQuery(() => {
		const read = options.read();
		const key = JSON.stringify(read.queryKey);
		budget.read(key);
		return {
			queryKey: read.queryKey,
			queryFn: async ({ pageParam, signal, client }) => {
				const cursor = pageParam as string | undefined;
				try {
					const page = await read.queryFn({ cursor, signal, client });
					budget.landed(key, cursor);
					return page;
				} catch (err) {
					if (!budget.restart(key, cursor, err)) throw err;
					const held = { key, rows: allItems(), done: false };
					restart = held;
					queueMicrotask(
						() =>
							void client.resetQueries({ queryKey: read.queryKey, exact: true }).finally(() => {
								if (restart === held) restart = { ...held, done: true };
							})
					);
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

	// A restart resets the query, which empties its data: the rows the person was reading stay (`restart.rows`) until the
	// reset's first page lands (`done`, set when the reset settled, and the query has data again), then they go.
	const allItems = (): T[] => (query.data?.pages ?? []).flatMap((p) => p.items);
	const identityKey = $derived(JSON.stringify(options.read().queryKey));
	const search = createShortPageSearch({
		query,
		rows: () => allItems().length,
		identity: () => identityKey,
		pageRows: options.pageRows ?? 20
	});
	let restart = $state.raw<{ key: string; rows: T[]; done: boolean } | null>(null);
	/** The rows kept on screen, while a restart waits for its first page; null when the query's own are shown. */
	const heldRows = (): T[] | null =>
		restart !== null &&
		restart.key === identityKey &&
		!query.isError &&
		!(restart.done && query.data !== undefined)
			? restart.rows
			: null;
	$effect(() => {
		if (!restart) return;
		if (
			restart.key !== identityKey ||
			query.isError ||
			(restart.done && query.data !== undefined)
		) {
			const landed = restart.done && query.data !== undefined && restart.key === identityKey;
			restart = null;
			if (landed) scrollToTop(rootRef ?? sentinelRef);
		}
	});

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
			return heldRows() ?? allItems();
		},
		get state() {
			// a list switched off has asked nothing yet: that is "nothing to show", not a read that never ends
			if (heldRows()) return 'ready';
			if (query.isPending) return enabled() ? 'pending' : 'empty';
			if (query.isError) return 'error';
			// a page of no rows that says `has_more` is a short page, not the end: the footer goes on loading
			if (this.items.length === 0 && !query.hasNextPage) return 'empty';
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
		get searching() {
			return search.searching;
		},
		get paused() {
			return search.paused;
		},
		keepSearching: () => search.keepSearching(),
		get truncated() {
			return stoppedEarly(query.data?.pages.at(-1), query.hasNextPage ?? false);
		}
	};
}
