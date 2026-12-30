/**
 * The applications of a credit are a keyset list: while Go says there is more, the list offers "Load more" and asks for
 * the next page, as every list of the app does (`PagedList`), so a record with many applications shows all of them.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const paging = vi.hoisted(() => ({
	hasNextPage: true,
	loadMore: undefined as unknown as () => void
}));
vi.mock('#lib/features/credit/queries.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...(await import('../purchase/purchase-queries-stand-in.ts')).creditQueriesStub(),
	applicationsList: () => ({
		items: [],
		state: 'ready',
		get hasNextPage() {
			return paging.hasNextPage;
		},
		isFetchingNextPage: false,
		truncated: false,
		query: {
			error: null,
			isPending: false,
			isError: false,
			fetchNextPage: () => paging.loadMore()
		},
		sentinelRef: null,
		rootRef: null,
		loadMore: () => paging.loadMore()
	})
}));
vi.mock('#lib/features/users/index.ts', async () =>
	(await import('../purchase/purchase-queries-stand-in.ts')).membersStub()
);
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import CreditApplications from '#lib/features/credit/components/CreditApplications.svelte';
import { button, cleanup, mountIn, resetWorld } from '../purchase/purchase-queries-stand-in.ts';

afterEach(cleanup);

const show = () => {
	resetWorld();
	mountIn(CreditApplications, {
		side: 'customer',
		filter: { source_id: '00000000-0000-4000-8000-000000000001' },
		heading: 'Set against',
		canUndo: false
	});
};

describe('credit applications paging', () => {
	it('offers Load more while Go says there is more, and asks for the next page', () => {
		paging.hasNextPage = true;
		paging.loadMore = vi.fn();
		show();
		const more = button(document.body, 'Load more');
		expect(more).toBeDefined();
		more!.click();
		expect(paging.loadMore).toHaveBeenCalledOnce();
	});

	it('offers nothing to load once the last page is in', () => {
		paging.hasNextPage = false;
		paging.loadMore = vi.fn();
		show();
		expect(button(document.body, 'Load more')).toBeUndefined();
	});
});
