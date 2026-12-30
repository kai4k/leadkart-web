/**
 * A refused cursor against the real TanStack query core (review A-M3): the restart resets the query in a microtask
 * while TanStack is still settling the refused `fetchNextPage`. The list must end on its fresh first page: one page,
 * no error, more to load. The other tests of `createInfiniteList` fake the query; this one runs the real observer.
 */
import { describe, expect, it, vi } from 'vitest';
import type * as SvelteQuery from '@tanstack/svelte-query';
import { inRoot } from './root.svelte.ts';

const captured = vi.hoisted(() => ({ opts: undefined as unknown }));
vi.mock('@tanstack/svelte-query', async (original) => ({
	...(await original<typeof SvelteQuery>()),
	createInfiniteQuery: (fn: () => unknown) => {
		captured.opts = fn();
		return { data: undefined, isPending: true, hasNextPage: false };
	}
}));

import { InfiniteQueryObserver, QueryClient, type InfiniteData } from '@tanstack/svelte-query';
import { ValidationError } from '#lib/api/api-errors.ts';
import { createInfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';

describe('createInfiniteList on the real query core', () => {
	it('a next page refused after a deploy ends on a fresh first page: 1 page, no error, more to load', async () => {
		const refused = new ValidationError({}, 400, 'cursor of another build');
		refused.code = 'invalid_cursor';
		const queryFn = vi
			.fn()
			.mockResolvedValueOnce({ items: [1, 2], has_more: true, next_cursor: 'old' })
			.mockRejectedValueOnce(refused)
			.mockResolvedValueOnce({ items: [1, 2], has_more: true, next_cursor: 'fresh' });
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'deploy'], queryFn }) })
		);

		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		type Pages = InfiniteData<{ items: number[] }, string | undefined>;
		const observer = new InfiniteQueryObserver<{ items: number[] }, Error, Pages>(
			client,
			captured.opts as ConstructorParameters<
				typeof InfiniteQueryObserver<{ items: number[] }, Error, Pages>
			>[1]
		);
		const unsubscribe = observer.subscribe(() => {});
		await vi.waitFor(() => expect(observer.getCurrentResult().data?.pages).toHaveLength(1));

		await observer.fetchNextPage();
		await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(3));
		await vi.waitFor(() => expect(observer.getCurrentResult().isFetching).toBe(false));

		const result = observer.getCurrentResult();
		expect(result.data?.pages).toHaveLength(1);
		expect(result.data?.pageParams).toEqual([undefined]);
		expect(result.error).toBeNull();
		expect(result.isError).toBe(false);
		expect(result.hasNextPage).toBe(true);
		expect(queryFn.mock.calls.map(([ctx]) => (ctx as { cursor?: string }).cursor)).toEqual([
			undefined,
			'old',
			undefined
		]);

		unsubscribe();
		client.clear();
		dispose();
	});
});
