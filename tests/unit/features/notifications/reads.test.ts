/**
 * The inbox's reads: the badge is one cheap count that is off for a shell that may not read it, and the list is
 * keyset-paged under the same root as the writes' projection, auto-loading past a page only while it shows a row.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	queries: [] as Array<() => Record<string, unknown>>,
	lists: [] as Array<Record<string, (...a: never[]) => unknown>>
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createQuery: (fn: () => Record<string, unknown>) => {
		h.queries.push(fn);
		return {};
	}
}));
vi.mock('#lib/hooks/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createInfiniteList: (o: Record<string, (...a: never[]) => unknown>) => {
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
import { fakeNotification } from '../../../support/fake/vitest.ts';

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
		expect(o.queryKey!()).toEqual(['notifications', 'list']);
		await o.queryFn!({ cursor: 'c3', signal } as never);
		expect(gw.listNotifications).toHaveBeenCalledWith({ cursor: 'c3' }, signal);
	});

	it('stops auto-loading on a page where every notice was dismissed', () => {
		inboxList();
		const continues = h.lists[0]!.continuesAfter!;
		const page = (...states: Array<'unread' | 'read' | 'dismissed'>) => ({
			items: states.map((state) => fakeNotification({ state }))
		});
		expect(continues(page('dismissed', 'dismissed') as never)).toBe(false);
		expect(continues(page('dismissed', 'read') as never)).toBe(true);
	});
});
