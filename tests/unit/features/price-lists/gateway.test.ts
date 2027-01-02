/** The price-list gateway and query hooks: Go's routes, and what each write refreshes. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	api: {
		get: vi.fn(),
		postJson: vi.fn(),
		patchJson: vi.fn(),
		putJson: vi.fn()
	},
	mutations: [] as Array<Record<string, (...a: never[]) => unknown>>,
	queries: [] as Array<() => Record<string, unknown>>,
	lists: [] as Array<() => Record<string, unknown>>
}));
vi.mock('#lib/api/bff-client.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	api: h.api
}));
vi.mock('#lib/api/mutations.ts', () => ({
	createResourceMutation: (o: Record<string, (...a: never[]) => unknown>) => h.mutations.push(o)
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createQuery: (fn: () => Record<string, unknown>) => h.queries.push(fn)
}));
vi.mock('#lib/hooks/index.ts', () => ({
	createInfiniteList: (o: { read: () => Record<string, unknown> }) => h.lists.push(o.read)
}));

import * as q from '#lib/features/price-lists/queries.ts';

type Fn = (...a: unknown[]) => unknown;
const signal = new AbortController().signal;

beforeEach(() => {
	vi.clearAllMocks();
	h.api.get.mockResolvedValue({ items: [] });
	h.mutations = [];
});

describe('price list gateway and queries', () => {
	it('lists and reads through the hooks', async () => {
		q.priceListsList(() => ({ tier: 'pts' }));
		await (h.lists[0]!().queryFn as Fn)({ cursor: 'c1', signal });
		expect(h.api.get).toHaveBeenLastCalledWith('/v1/orders/price-lists', expect.anything(), {
			query: expect.objectContaining({ tier: 'pts', cursor: 'c1' }),
			signal
		});

		q.priceListQuery(() => 'p1');
		const read = h.queries[0]!();
		expect(read.enabled).toBe(true);
		await (read.queryFn as Fn)({ signal });
		expect(h.api.get).toHaveBeenLastCalledWith('/v1/orders/price-lists/p1', expect.anything(), {
			signal
		});
	});

	it('writes to Go routes and refreshes the lists', () => {
		q.createPriceListMutation();
		q.updatePriceListMutation();
		q.setPriceListItemsMutation();
		q.setPriceListActiveMutation();
		const [create, update, items, active] = h.mutations as unknown as Array<Record<string, Fn>>;
		const vars = { id: 'p1', req: {}, active: true, expected_version: 2 };

		create!.fn!({});
		update!.fn!(vars);
		items!.fn!(vars);
		active!.fn!(vars);
		active!.fn!({ ...vars, active: false });
		expect(h.api.patchJson.mock.calls[0]![0]).toBe('/v1/orders/price-lists/p1');
		expect(h.api.putJson.mock.calls[0]![0]).toBe('/v1/orders/price-lists/p1/items');
		expect(h.api.postJson.mock.calls.map((c) => c.slice(0, 2))).toEqual([
			['/v1/orders/price-lists', {}],
			['/v1/orders/price-lists/p1/activations', { expected_version: 2 }],
			['/v1/orders/price-lists/p1/withdrawals', { expected_version: 2 }]
		]);

		for (const m of [create!, update!, items!, active!]) expect(m.invalidate!()).toHaveLength(1);
		for (const m of [update!, items!, active!]) {
			expect(m.writes!(vars, 'res')).toHaveLength(1);
			expect(m.invalidateOnError!(vars)).toHaveLength(1);
		}
		expect(active!.successToast!(vars)).toBe('Price list activated');
	});
});
