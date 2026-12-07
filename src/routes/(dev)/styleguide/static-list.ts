import type { InfiniteList, InfiniteListState } from '#lib/hooks/index.ts';

/**
 * A static stand-in for a keyset-paged list in one of its states (nothing is fetched): the catalogue's lists, the
 * layout page's panes and the PickTable demo all use it, so none hand-writes the list shape.
 */
export function staticList<T>(
	items: ReadonlyArray<T>,
	state: InfiniteListState = 'ready'
): InfiniteList<T> {
	return {
		query: {
			error: state === 'error' ? new Error('demo') : null,
			refetch: () => Promise.resolve(),
			fetchNextPage: () => Promise.resolve()
		},
		meta: undefined,
		sentinelRef: null,
		rootRef: null,
		items: state === 'ready' ? [...items] : [],
		state,
		error: null,
		isFetching: false,
		isFetchingNextPage: false,
		hasNextPage: false,
		truncated: false
	} as unknown as InfiniteList<T>;
}
