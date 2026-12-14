/**
 * The activity feeds read as keyset pages: the cursor goes to Go as it is, the filters ride with every page, and
 * a page that has a next cursor says there is more.
 */
import { describe, expect, it, vi } from 'vitest';
import { inRoot } from '../../hooks/root.svelte.ts';

type Captured = {
	queryKey: readonly unknown[];
	queryFn: (ctx: { pageParam: string | undefined; signal: AbortSignal }) => Promise<unknown>;
	enabled: boolean;
};
const captured = vi.hoisted(() => ({ opts: undefined as unknown }));
vi.mock('@tanstack/svelte-query', () => ({
	createInfiniteQuery: (fn: () => unknown) => {
		captured.opts = fn();
		return { data: undefined, isPending: true, hasNextPage: false };
	}
}));
const gw = vi.hoisted(() => ({ listTenantActivity: vi.fn(), listMyActivity: vi.fn() }));
vi.mock('#lib/features/audit/api.ts', () => gw);
vi.mock('#lib/features/audit/api', () => gw);

import { myActivityList, tenantActivityList } from '#lib/features/audit/queries.ts';

const page = (next_cursor: string | null) => ({
	items: [{ id: 'e1' }],
	next_cursor
});
const signal = new AbortController().signal;

describe('tenantActivityList', () => {
	it('reads a page with its cursor and the filters, and says there is more while Go has a cursor', async () => {
		gw.listTenantActivity.mockResolvedValue(page('next'));
		const { dispose } = inRoot(() =>
			tenantActivityList(
				() => 'tenant-1',
				() => ({ actor: 'm1', from: '2026-11-01T00:00:00.000Z' })
			)
		);
		const opts = captured.opts as Captured;
		const result = await opts.queryFn({ pageParam: 'c2', signal });
		expect(gw.listTenantActivity).toHaveBeenCalledWith(
			'tenant-1',
			{ actor: 'm1', from: '2026-11-01T00:00:00.000Z', cursor: 'c2' },
			signal,
			undefined // no load transport: the page's own read
		);
		expect(result).toEqual({ items: [{ id: 'e1' }], has_more: true, next_cursor: 'next' });
		dispose();
	});

	it('the last page says it is the last', async () => {
		gw.listTenantActivity.mockResolvedValue(page(null));
		const { dispose } = inRoot(() => tenantActivityList(() => 'tenant-1'));
		const result = await (captured.opts as Captured).queryFn({ pageParam: undefined, signal });
		expect(result).toEqual({ items: [{ id: 'e1' }], has_more: false });
		dispose();
	});

	it('a different filter is a different list; no company, nothing asked', () => {
		const a = inRoot(() =>
			tenantActivityList(
				() => 'tenant-1',
				() => ({ actor: 'm1' })
			)
		);
		const keyA = (captured.opts as Captured).queryKey;
		a.dispose();
		const b = inRoot(() =>
			tenantActivityList(
				() => 'tenant-1',
				() => ({ actor: 'm2' })
			)
		);
		expect((captured.opts as Captured).queryKey).not.toEqual(keyA);
		b.dispose();
		const none = inRoot(() => tenantActivityList(() => ''));
		expect((captured.opts as Captured).enabled).toBe(false);
		none.dispose();
	});
});

describe('myActivityList', () => {
	it('reads the caller’s own feed page by page', async () => {
		gw.listMyActivity.mockResolvedValue(page('n2'));
		const { dispose } = inRoot(() => myActivityList());
		const result = await (captured.opts as Captured).queryFn({ pageParam: 'c1', signal });
		expect(gw.listMyActivity).toHaveBeenCalledWith({ cursor: 'c1' }, signal, undefined);
		expect(result).toMatchObject({ has_more: true, next_cursor: 'n2' });
		dispose();
	});
});
