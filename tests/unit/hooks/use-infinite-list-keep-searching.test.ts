/**
 * A short page is searched past (Go 5az/5ay: a scan budget may answer a page of few rows, or none, with `has_more`).
 * While `has_more` and fewer than a page of rows arrived, the list continues by itself, up to 5 requests in a row; it
 * says "searching" meanwhile (never "empty"); after 5 it pauses for "Keep searching", which continues from the cursor.
 */
import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { inRoot } from './root.svelte.ts';
import {
	createFakeInfiniteQuery,
	installFakeIntersectionObserver
} from '../components/fake-infinite-query.svelte.ts';

const h = vi.hoisted(() => ({ query: undefined as unknown }));
vi.mock('@tanstack/svelte-query', () => ({ createInfiniteQuery: () => h.query }));

import { createInfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';

afterEach(() => vi.unstubAllGlobals());

function setup(initial: Parameters<typeof createFakeInfiniteQuery>[0]) {
	const fake = createFakeInfiniteQuery(initial);
	h.query = fake;
	installFakeIntersectionObserver();
	const made = inRoot(() =>
		createInfiniteList<number>({ read: () => ({ queryKey: ['t'], queryFn: vi.fn() }) })
	);
	flushSync();
	return { fake, list: made.value, dispose: made.dispose };
}

describe('createInfiniteList keeps searching past a short page', () => {
	it('asks for the next page by itself after a page of no rows that has more, and says it is searching', () => {
		const { fake, list, dispose } = setup({ rows: 0 });
		expect(fake.fetchNextPage).toHaveBeenCalledTimes(1);
		expect(list.searching).toBe(true);
		expect(list.paused).toBe(false);
		expect(list.state).toBe('ready');
		dispose();
	});

	it('does not search past a full page, nor past the last page', () => {
		const full = setup({ rows: 20 });
		expect(full.fake.fetchNextPage).not.toHaveBeenCalled();
		expect(full.list.searching).toBe(false);
		full.dispose();
		const last = setup({ rows: 0, hasNextPage: false });
		expect(last.fake.fetchNextPage).not.toHaveBeenCalled();
		expect(last.list.state).toBe('empty');
		last.dispose();
	});

	it('continues on every short page that lands, 5 requests in a row, then pauses', () => {
		const { fake, list, dispose } = setup({ rows: 3 });
		for (let page = 2; page <= 5; page += 1) {
			expect(fake.fetchNextPage).toHaveBeenCalledTimes(page - 1);
			fake.land();
			flushSync();
		}
		// the fifth page landed: no sixth request by itself
		expect(fake.fetchNextPage).toHaveBeenCalledTimes(4);
		expect(list.searching).toBe(false);
		expect(list.paused).toBe(true);
		dispose();
	});

	it('"Keep searching" continues from the cursor and allows 5 more', () => {
		const { fake, list, dispose } = setup({ rows: 0, pages: 5 });
		expect(list.paused).toBe(true);
		expect(fake.fetchNextPage).not.toHaveBeenCalled();
		list.keepSearching();
		flushSync();
		expect(fake.fetchNextPage).toHaveBeenCalledTimes(1);
		expect(list.paused).toBe(false);
		fake.land();
		flushSync();
		expect(fake.fetchNextPage).toHaveBeenCalledTimes(2);
		dispose();
	});

	it('stops searching when rows fill a page', () => {
		const { fake, list, dispose } = setup({ rows: 0 });
		fake.setRows(20);
		fake.land();
		flushSync();
		expect(fake.fetchNextPage).toHaveBeenCalledTimes(1);
		expect(list.searching).toBe(false);
		dispose();
	});
});
