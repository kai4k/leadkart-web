import { describe, expect, it } from 'vitest';
import { narrowList } from '#lib/hooks/use-narrowed-list.svelte.ts';
import type { InfiniteList, InfiniteListState } from '#lib/hooks/index.ts';

function fakeList(
	items: string[],
	over: { state?: InfiniteListState; hasNextPage?: boolean } = {}
): InfiniteList<string> {
	return {
		query: {} as InfiniteList<string>['query'],
		meta: { active: 2 },
		sentinelRef: null,
		rootRef: null,
		items,
		state: over.state ?? (items.length === 0 ? 'empty' : 'ready'),
		error: null,
		isFetching: false,
		isFetchingNextPage: false,
		hasNextPage: over.hasNextPage ?? false,
		truncated: false
	};
}

describe('narrowList', () => {
	it('shows only the rows the test keeps', () => {
		const narrowed = narrowList(
			fakeList(['Meera', 'Ravi', 'Mohan']),
			() => (s) => s.startsWith('M')
		);
		expect(narrowed.items).toEqual(['Meera', 'Mohan']);
		expect(narrowed.state).toBe('ready');
	});

	it("keeps the list's first-page meta (the chips' counts are the list's, not the rows')", () => {
		expect(narrowList(fakeList(['a']), () => () => false).meta).toEqual({ active: 2 });
	});

	it('no test shows every row', () => {
		expect(narrowList(fakeList(['a', 'b']), () => null).items).toEqual(['a', 'b']);
	});

	it('follows the test as it changes', () => {
		let needle = 'a';
		const narrowed = narrowList(fakeList(['ab', 'bc']), () => (s) => s.includes(needle));
		expect(narrowed.items).toEqual(['ab']);
		needle = 'c';
		expect(narrowed.items).toEqual(['bc']);
	});

	it('nothing kept on the last page is empty', () => {
		const narrowed = narrowList(fakeList(['Ravi']), () => (s) => s.startsWith('Z'));
		expect(narrowed.state).toBe('empty');
	});

	it('nothing kept with another page behind it is not empty yet: the sentinel keeps reading', () => {
		const narrowed = narrowList(
			fakeList(['Ravi'], { hasNextPage: true }),
			() => (s) => s.startsWith('Z')
		);
		expect(narrowed.state).toBe('ready');
		expect(narrowed.hasNextPage).toBe(true);
	});

	it("passes the list's own pending and error states through", () => {
		expect(narrowList(fakeList([], { state: 'pending' }), () => () => false).state).toBe('pending');
		expect(narrowList(fakeList([], { state: 'error' }), () => () => false).state).toBe('error');
	});

	it("hands the sentinel to the list's own", () => {
		const list = fakeList(['a']);
		const narrowed = narrowList(list, () => null);
		const el = document.createElement('div');
		narrowed.sentinelRef = el;
		expect(list.sentinelRef).toBe(el);
	});
});
