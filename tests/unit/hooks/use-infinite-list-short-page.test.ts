/**
 * A short page is not the end (W3 lists 4, Task 4). Go's follow-ups list filters a page after it reads it, so a page may
 * hold few rows, or none, and still say `has_more` with a `next_cursor`. The list then keeps loading ("Load more" and
 * the scroll sentinel) and is empty only when no page is left, never on a first page of no rows.
 */
import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { inRoot } from './root.svelte.ts';

const q = vi.hoisted(() => ({
	data: undefined as unknown,
	hasNextPage: false,
	fetchNextPage: undefined as unknown as ReturnType<typeof vi.fn>
}));
vi.mock('@tanstack/svelte-query', () => ({
	createInfiniteQuery: () => ({
		get data() {
			return q.data;
		},
		isPending: false,
		isError: false,
		isFetching: false,
		isFetchingNextPage: false,
		get hasNextPage() {
			return q.hasNextPage;
		},
		get fetchNextPage() {
			return q.fetchNextPage;
		}
	})
}));

import { createInfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';

const firstPage = (hasMore: boolean, rows = 0) => ({
	pages: [
		{
			items: Array.from({ length: rows }, (_, i) => i),
			has_more: hasMore,
			next_cursor: hasMore ? 'c2' : undefined
		}
	],
	pageParams: [undefined]
});

const observers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
vi.stubGlobal(
	'IntersectionObserver',
	class {
		constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
			observers.push(cb);
		}
		observe() {}
		disconnect() {}
	}
);

afterEach(() => {
	observers.length = 0;
});

describe('createInfiniteList on a short page', () => {
	it('a first page of no rows that has more is not empty', () => {
		q.data = firstPage(true);
		q.hasNextPage = true;
		const { value, dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t'], queryFn: vi.fn() }) })
		);
		expect(value.items).toEqual([]);
		expect(value.hasNextPage).toBe(true);
		expect(value.state).toBe('ready');
		dispose();
	});

	it('a first page of no rows that is the last is empty', () => {
		q.data = firstPage(false);
		q.hasNextPage = false;
		const { value, dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t'], queryFn: vi.fn() }) })
		);
		expect(value.state).toBe('empty');
		dispose();
	});

	it('the scroll sentinel keeps loading past a full page when the list says so, and stops there when it does not', () => {
		q.data = firstPage(true, 20);
		q.hasNextPage = true;
		q.fetchNextPage = vi.fn();
		for (const [continuesAfter, loads] of [
			[() => true, 1],
			[() => false, 0]
		] as const) {
			q.fetchNextPage.mockClear();
			const { value, dispose } = inRoot(() =>
				createInfiniteList<number>({
					read: () => ({ queryKey: ['t'], queryFn: vi.fn() }),
					continuesAfter
				})
			);
			value.sentinelRef = document.createElement('div');
			flushSync();
			for (const cb of observers) cb([{ isIntersecting: true }]);
			expect(q.fetchNextPage).toHaveBeenCalledTimes(loads);
			observers.length = 0;
			dispose();
		}
	});

	it('by default the scroll sentinel keeps loading past a page that has rows', () => {
		q.data = firstPage(true, 20);
		q.hasNextPage = true;
		q.fetchNextPage = vi.fn();
		const { value, dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t'], queryFn: vi.fn() }) })
		);
		value.sentinelRef = document.createElement('div');
		flushSync();
		for (const cb of observers) cb([{ isIntersecting: true }]);
		expect(q.fetchNextPage).toHaveBeenCalledTimes(1);
		dispose();
	});
});
