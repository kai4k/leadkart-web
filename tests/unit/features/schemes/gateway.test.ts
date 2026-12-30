/** The schemes gateway and query hooks: Go's routes, and what each write refreshes. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	api: {
		get: vi.fn(),
		postJson: vi.fn(),
		patchJson: vi.fn()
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

import * as q from '#lib/features/schemes/queries.ts';

type Fn = (...a: unknown[]) => unknown;
const signal = new AbortController().signal;

beforeEach(() => {
	vi.clearAllMocks();
	h.api.get.mockResolvedValue({ items: [] });
	h.mutations = [];
});

describe('schemes gateway and queries', () => {
	it('lists and reads through the hooks', async () => {
		q.schemesList(() => ({ status: 'active' }));
		await (h.lists[0]!().queryFn as Fn)({ cursor: 'c1', signal });
		expect(h.api.get).toHaveBeenLastCalledWith('/v1/orders/schemes', expect.anything(), {
			query: expect.objectContaining({ status: 'active', cursor: 'c1' }),
			signal
		});

		q.schemeQuery(() => 's1');
		const read = h.queries[0]!();
		expect(read.enabled).toBe(true);
		await (read.queryFn as Fn)({ signal });
		expect(h.api.get).toHaveBeenLastCalledWith('/v1/orders/schemes/s1', expect.anything(), {
			signal
		});
	});

	it('writes to Go routes and refreshes the lists', () => {
		q.createSchemeMutation();
		q.updateSchemeMutation();
		q.setSchemeActiveMutation();
		const [create, update, active] = h.mutations as unknown as Array<Record<string, Fn>>;
		const vars = { id: 's1', req: {}, active: true };

		create!.fn!({});
		update!.fn!(vars);
		active!.fn!(vars);
		active!.fn!({ ...vars, active: false });
		expect(h.api.patchJson.mock.calls[0]![0]).toBe('/v1/orders/schemes/s1');
		expect(h.api.postJson.mock.calls.map((c) => c[0])).toEqual([
			'/v1/orders/schemes',
			'/v1/orders/schemes/s1/activations',
			'/v1/orders/schemes/s1/deactivations'
		]);

		for (const m of [create!, update!, active!]) expect(m.invalidate!()).toHaveLength(1);
		expect(update!.writes!(vars, 'res')).toHaveLength(1);
		expect(active!.writes!(vars, 'res')).toHaveLength(1);
		expect(update!.invalidateOnError!(vars)).toHaveLength(1);
		expect(active!.successToast!(vars)).toBe('Scheme activated');
	});

	it('asks for the applicable schemes of a customer', async () => {
		const orders = await import('#lib/features/orders/api.ts');
		const { applicableSchemesQuery } = await import('#lib/features/orders/queries.ts');
		applicableSchemesQuery(
			() => 'l1',
			() => ['p2', 'p1']
		);
		const read = h.queries.at(-1)!();
		expect(read.enabled).toBe(true);
		await (read.queryFn as Fn)({ signal });
		expect(h.api.get).toHaveBeenLastCalledWith('/v1/orders/applicable-schemes', expect.anything(), {
			query: { customer_lead_id: 'l1', product_ids: 'p1,p2' },
			signal
		});
		expect(orders.listApplicableSchemes).toBeTypeOf('function');
	});
});
