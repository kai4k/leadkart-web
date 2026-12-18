/**
 * `narrowList`: a list Go returns whole (the roles of a company: a few dozen, one page), narrowed here by what the
 * person typed. The rows that pass are `items`, nothing kept is `empty` (not `ready` with nothing in it), and the
 * rest (the cursor, the failure) is the list's own, so a `ListPane` and its footer read it like any other list.
 *
 * It never pages a directory in the browser to narrow it: while a test is on, no next page is read (the sentinel is
 * not handed to the list and `hasNextPage` is false). A list Go can search is searched by Go (`q` on the request,
 * as Team and Companies do), never through this.
 *
 * Svelte canon: a closure over the list, getters only; call it while a component initialises (it holds one effect
 * that hands the sentinel to the list only while nothing narrows it).
 */
import type { InfiniteList, InfiniteListState } from './use-infinite-list.svelte';

export function narrowList<T, M = unknown>(
	list: InfiniteList<T, M>,
	getKeep: () => ((item: T) => boolean) | null
): InfiniteList<T, M> {
	let sentinel = $state<HTMLElement | null>(null);
	$effect.pre(() => {
		list.sentinelRef = getKeep() ? null : sentinel;
	});
	const items = (): T[] => {
		const keep = getKeep();
		return keep ? list.items.filter(keep) : list.items;
	};
	return {
		get query() {
			return list.query;
		},
		get meta() {
			return list.meta;
		},
		get sentinelRef() {
			return sentinel;
		},
		set sentinelRef(el: HTMLElement | null) {
			sentinel = el;
		},
		get rootRef() {
			return list.rootRef;
		},
		set rootRef(el: HTMLElement | null) {
			list.rootRef = el;
		},
		get items() {
			return items();
		},
		get state(): InfiniteListState {
			if (list.state === 'ready' && items().length === 0) return 'empty';
			return list.state;
		},
		get error() {
			return list.error;
		},
		get isFetching() {
			return list.isFetching;
		},
		get isFetchingNextPage() {
			return list.isFetchingNextPage;
		},
		get hasNextPage() {
			return getKeep() ? false : list.hasNextPage;
		},
		get truncated() {
			return list.truncated;
		},
		get searching() {
			return list.searching;
		},
		get paused() {
			return list.paused;
		},
		keepSearching: () => list.keepSearching()
	};
}
