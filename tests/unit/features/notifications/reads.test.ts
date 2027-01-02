/**
 * The inbox's reads: the badge is one cheap count that is off for a shell that may not read it, and the list is
 * keyset-paged under the same root as the writes' projection, auto-loading past a page only while it shows a row.
 */
import { QueryClient } from '@tanstack/svelte-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InfiniteListOptions } from '#lib/hooks/use-infinite-list.svelte.ts';

const h = vi.hoisted(() => ({
	queries: [] as Array<() => Record<string, unknown>>,
	lists: [] as InfiniteListOptions<unknown>[]
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useQueryClient: () => ({ getQueryData: () => undefined, invalidateQueries: vi.fn() }),
	createQuery: (fn: () => Record<string, unknown>) => {
		h.queries.push(fn);
		return {};
	}
}));
vi.mock('#lib/hooks/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createInfiniteList: (o: InfiniteListOptions<unknown>) => {
		h.lists.push(o);
		return {};
	}
}));
const gw = vi.hoisted(() => ({
	getUnreadCount: vi.fn(),
	listNotifications: vi.fn()
}));
vi.mock('#lib/features/notifications/api.ts', () => gw);

import { inboxList, unreadCountQuery } from '#lib/features/notifications/queries.ts';

const signal = new AbortController().signal;

beforeEach(() => {
	vi.clearAllMocks();
	h.queries = [];
	h.lists = [];
});

describe('unreadCountQuery', () => {
	it('reads the count under the notifications root, only while the shell may', async () => {
		let allowed = false;
		unreadCountQuery(() => allowed);
		const o = () =>
			h.queries[0]!() as {
				queryKey: unknown[];
				enabled: boolean;
				queryFn: (c: { signal: AbortSignal }) => unknown;
			};
		expect(o().queryKey).toEqual(['notifications', 'unread-count']);
		expect(o().enabled).toBe(false);
		allowed = true;
		expect(o().enabled).toBe(true);
		gw.getUnreadCount.mockResolvedValue(4);
		expect(await o().queryFn({ signal })).toBe(4);
		expect(gw.getUnreadCount).toHaveBeenCalledWith(signal);
	});
});

describe('inboxList', () => {
	it('pages the list by cursor under the list key', async () => {
		inboxList();
		const o = h.lists[0]!;
		expect(o.read().queryKey).toEqual(['notifications', 'list']);
		await o.read().queryFn({ cursor: 'c3', signal, client: new QueryClient() });
		expect(gw.listNotifications).toHaveBeenCalledWith({ cursor: 'c3' }, signal);
	});

	it('asks the server for one kind by its categories, under its own key below the list key', async () => {
		inboxList(() => 'stock');
		const o = h.lists[0]!;
		const key = o.read().queryKey;
		expect(key.slice(0, 2)).toEqual(['notifications', 'list']);
		expect(key).toHaveLength(3);
		await o.read().queryFn({ cursor: undefined, signal, client: new QueryClient() });
		const [params] = gw.listNotifications.mock.calls[0]!;
		expect(params.category).toContain('stock_expiring');
		expect(params.category).not.toContain('lead_assigned');
	});

	it('has no stop rule of its own: Go leaves dismissed notices out, so every page is one to show (INB-C1)', () => {
		inboxList();
		expect(h.lists[0]!.continuesAfter).toBeUndefined();
	});
});
