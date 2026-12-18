/**
 * The search past a short page, for `createInfiniteList` (`use-infinite-list.svelte.ts`). Go 5az/5ay: a scan budget
 * may answer a page of few rows, or none, with `has_more`. While there is more and fewer than `pageRows` rows arrived,
 * the list asks for the next page by itself, up to `SEARCH_REQUESTS` requests in a row (`searching`: the screen says
 * "Searching…", never "no results"). After that it is `paused`: `keepSearching()` (the "Keep searching" button)
 * continues from the cursor for another run. A new list identity (filters, sort, search) starts a new run. The list is
 * empty only when no row arrived and nothing is left. Call from a component's setup (it declares `$effect`s).
 */
import { SEARCH_REQUESTS } from './infinite-list-support.ts';

/** What the search reads of the query. */
export interface ShortPageQuery {
	readonly data: { pages: unknown[] } | undefined;
	readonly hasNextPage: boolean | undefined;
	readonly isError: boolean;
	readonly isFetching: boolean;
	readonly isFetchingNextPage: boolean;
	fetchNextPage(): Promise<unknown>;
}

export interface ShortPageSearch {
	/** Short so far and continuing by itself: say "Searching…". */
	readonly searching: boolean;
	/** Short so far and the run of requests is spent: offer "Keep searching". */
	readonly paused: boolean;
	/** Continues from the cursor for another run of requests. */
	keepSearching(): void;
}

export function createShortPageSearch(options: {
	query: ShortPageQuery;
	rows: () => number;
	identity: () => string;
	pageRows: number;
}): ShortPageSearch {
	const { query } = options;
	// the page count a run of automatic requests may reach; "Keep searching" lifts it by another run
	let searchUntil = $state(SEARCH_REQUESTS);
	const pageCount = () => query.data?.pages.length ?? 0;
	const short = () =>
		!query.isError && (query.hasNextPage ?? false) && options.rows() < options.pageRows;
	const searching = () => short() && pageCount() < searchUntil;
	$effect(() => {
		void options.identity();
		searchUntil = SEARCH_REQUESTS;
	});
	$effect(() => {
		if (!searching() || query.isFetching || query.isFetchingNextPage) return;
		void query.fetchNextPage();
	});
	return {
		get searching() {
			return searching();
		},
		get paused() {
			return short() && pageCount() >= searchUntil;
		},
		keepSearching() {
			searchUntil = pageCount() + SEARCH_REQUESTS;
		}
	};
}
