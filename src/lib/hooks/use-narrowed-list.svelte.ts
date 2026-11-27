/**
 * `narrowList`: an infinite list seen through a test. A small list Go answers whole and does not search (a company's
 * roles) is narrowed here by what the person typed: the rows that pass are `items`, an empty result is
 * `empty` (not `ready` with nothing in it), and everything else (the cursor, the sentinel, the failure) is the
 * list's own, so a `ListPane` and its footer read it like any other list. While the box narrows the rows and a next
 * page exists, the sentinel stays in view and loads it: the search reaches everyone, not only the first page.
 *
 * Svelte canon: a closure over the list, getters only; nothing is copied, so it follows the list as it grows.
 */
import type { InfiniteList, InfiniteListState } from './use-infinite-list.svelte';

export function narrowList<T, M = unknown>(
	list: InfiniteList<T, M>,
	getKeep: () => ((item: T) => boolean) | null
): InfiniteList<T, M> {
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
			return list.sentinelRef;
		},
		set sentinelRef(el: HTMLElement | null) {
			list.sentinelRef = el;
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
			// a page with more behind it is not "empty" yet: the sentinel is still reading
			if (list.state === 'ready' && items().length === 0)
				return list.hasNextPage ? 'ready' : 'empty';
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
			return list.hasNextPage;
		},
		get truncated() {
			return list.truncated;
		}
	};
}
