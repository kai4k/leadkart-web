import { flushSync } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { narrowList } from '#lib/hooks/use-narrowed-list.svelte.ts';
import type { InfiniteList, InfiniteListState } from '#lib/hooks/index.ts';
import { inRoot } from './root.svelte.ts';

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
		truncated: false,
		searching: false,
		paused: false,
		keepSearching: () => {}
	};
}

const roots: Array<() => void> = [];
function narrow(list: InfiniteList<string>, keep: () => ((s: string) => boolean) | null) {
	const { value, dispose } = inRoot(() => narrowList(list, keep));
	roots.push(dispose);
	return value;
}
afterEach(() => {
	for (const dispose of roots.splice(0)) dispose();
});

describe('narrowList', () => {
	it('shows only the rows the test keeps', () => {
		const narrowed = narrow(fakeList(['Meera', 'Ravi', 'Mohan']), () => (s) => s.startsWith('M'));
		expect(narrowed.items).toEqual(['Meera', 'Mohan']);
		expect(narrowed.state).toBe('ready');
	});

	it("keeps the list's first-page meta (the chips' counts are the list's, not the rows')", () => {
		expect(narrow(fakeList(['a']), () => () => false).meta).toEqual({ active: 2 });
	});

	it('no test shows every row', () => {
		expect(narrow(fakeList(['a', 'b']), () => null).items).toEqual(['a', 'b']);
	});

	it('follows the test as it changes', () => {
		let needle = 'a';
		const narrowed = narrow(fakeList(['ab', 'bc']), () => (s) => s.includes(needle));
		expect(narrowed.items).toEqual(['ab']);
		needle = 'c';
		expect(narrowed.items).toEqual(['bc']);
	});

	it('nothing kept on the last page is empty', () => {
		const narrowed = narrow(fakeList(['Ravi']), () => (s) => s.startsWith('Z'));
		expect(narrowed.state).toBe('empty');
	});

	it('never pages a directory in the browser to narrow it: while a test is on, no next page is read', () => {
		// a list Go can search is searched by Go (`q`); this narrows only a list Go returns whole (the roles)
		const list = fakeList(['Ravi'], { hasNextPage: true });
		const narrowed = narrow(list, () => (s) => s.startsWith('Z'));
		narrowed.sentinelRef = document.createElement('div');
		flushSync();
		expect(narrowed.hasNextPage).toBe(false);
		expect(narrowed.state).toBe('empty');
		// the list's own observer never sees the sentinel, so nothing loads on its own
		expect(list.sentinelRef).toBeNull();
	});

	it('pages as the list does when nothing narrows it', () => {
		expect(narrow(fakeList(['Ravi'], { hasNextPage: true }), () => null).hasNextPage).toBe(true);
	});

	it("passes the list's own pending and error states through", () => {
		expect(narrow(fakeList([], { state: 'pending' }), () => () => false).state).toBe('pending');
		expect(narrow(fakeList([], { state: 'error' }), () => () => false).state).toBe('error');
	});

	it("hands the sentinel to the list's own while nothing narrows it", () => {
		const list = fakeList(['a']);
		const narrowed = narrow(list, () => null);
		const el = document.createElement('div');
		narrowed.sentinelRef = el;
		flushSync();
		expect(list.sentinelRef).toBe(el);
	});
});
