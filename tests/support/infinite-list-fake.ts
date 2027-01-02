import type { InfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';

/** The fields of the query a list reads; a test sets only those its screen looks at. */
export type FakeListQuery = Partial<
	Record<'isPending' | 'isError' | 'isFetching' | 'error' | 'data', unknown>
> & {
	refetch?: () => unknown;
	fetchNextPage?: () => unknown;
};

/**
 * A stand-in for `createInfiniteList`: a finished, empty list, with whatever `over` says on top. Getters in `over`
 * stay getters, so a test can change what the list answers after it is made.
 */
export function fakeInfiniteList<T, M = unknown>(
	over: Partial<Omit<InfiniteList<T, M>, 'query'>> & { query?: FakeListQuery } = {}
): InfiniteList<T, M> {
	const list: InfiniteList<T, M> = {
		query: {
			isPending: false,
			isError: false,
			error: null,
			refetch: () => {},
			fetchNextPage: () => {}
		} as FakeListQuery as InfiniteList<T, M>['query'],
		meta: undefined,
		sentinelRef: null,
		rootRef: null,
		items: [],
		state: 'empty',
		error: null,
		isFetching: false,
		isFetchingNextPage: false,
		hasNextPage: false,
		truncated: false,
		searching: false,
		paused: false,
		keepSearching: () => {}
	};
	return Object.defineProperties(list, Object.getOwnPropertyDescriptors(over));
}
