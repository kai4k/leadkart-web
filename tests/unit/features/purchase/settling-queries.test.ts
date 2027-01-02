/**
 * A receipt's and a return's detail reads (X4E-5): each is asked again while Inventory has not answered, and a read that
 * finds it settled re-reads the lists, the order or bill it moved, and the stock (the press no longer does).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	queries: [] as Array<() => Record<string, unknown>>
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (fn: () => Record<string, unknown>) => {
				h.queries.push(fn);
				return {};
			}
		}
	)
);
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({ getReceipt: vi.fn(), getDebitNote: vi.fn() }));
vi.mock('#lib/features/purchase/api.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));
vi.mock('#lib/features/purchase/api', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));

import { debitNoteQuery, receiptQuery } from '#lib/features/purchase/queries.ts';
import { fakeDebitNote, fakeGoodsReceipt } from '../../../support/fake/vitest.ts';

type Opts = {
	queryKey: readonly unknown[];
	queryFn: (c: { signal: AbortSignal }) => Promise<unknown>;
	refetchInterval: (q: unknown) => number | false;
	enabled: boolean;
};
const signal = new AbortController().signal;
const last = () => h.queries.at(-1)!() as unknown as Opts;

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	h.queries = [];
});

const CASES = [
	{
		name: 'receipt',
		make: receiptQuery,
		get: () => gw.getReceipt,
		fake: (status: string) =>
			fakeGoodsReceipt({ status: status as ReturnType<typeof fakeGoodsReceipt>['status'] }),
		moving: 'pending',
		done: 'received',
		key: ['purchase', 'detail', 'receipt', 'r1'],
		moved: [['purchase', 'detail', 'order']]
	},
	{
		name: 'cancelled receipt',
		make: receiptQuery,
		get: () => gw.getReceipt,
		fake: (status: string) =>
			fakeGoodsReceipt({ status: status as ReturnType<typeof fakeGoodsReceipt>['status'] }),
		moving: 'cancelling',
		done: 'cancelled',
		key: ['purchase', 'detail', 'receipt', 'r1'],
		moved: [['purchase', 'detail', 'order']]
	},
	{
		name: 'debit note',
		make: debitNoteQuery,
		get: () => gw.getDebitNote,
		fake: (status: string) =>
			fakeDebitNote({ status: status as ReturnType<typeof fakeDebitNote>['status'] }),
		moving: 'pending',
		done: 'issued',
		key: ['purchase', 'detail', 'debitNote', 'r1'],
		moved: [['purchase', 'detail', 'bill']]
	}
] as const;

describe.each(CASES)('the $name detail', (c) => {
	async function read(o: Opts, status: string) {
		if (!h.qc.getQueryCache().find({ queryKey: c.key }))
			h.qc.setQueryData<unknown>(c.key, c.fake(status));
		c.get().mockResolvedValueOnce(c.fake(status));
		h.qc.setQueryData<unknown>(c.key, await o.queryFn({ signal }));
	}

	// the kind's own idea of moving: pending is moving, whatever it settled to is not
	it('is asked again while pending, and not once it settled', async () => {
		c.make(() => 'r1');
		const o = last();
		await read(o, c.moving);
		expect(o.refetchInterval(h.qc.getQueryCache().find({ queryKey: c.key }))).toBe(2000);
		await read(o, c.done);
		expect(o.refetchInterval(h.qc.getQueryCache().find({ queryKey: c.key }))).toBe(false);
	});

	it('reads the document by its id, and nothing without one', () => {
		c.make(() => 'r1');
		expect(last().queryKey).toEqual(c.key);
		expect(last().enabled).toBe(true);
		c.make(() => '');
		expect(last().enabled).toBe(false);
	});

	it('re-reads the lists, what it moved and the stock when a read finds it settled, and not before', async () => {
		const spy = vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
		c.make(() => 'r1');
		const o = last();
		await read(o, c.moving);
		await read(o, c.moving);
		expect(spy).not.toHaveBeenCalled();
		await read(o, c.done);
		const keys = spy.mock.calls.map((x) => x[0]?.queryKey);
		expect(keys).toContainEqual(['purchase', 'list', expect.any(String)]);
		for (const k of c.moved) expect(keys).toContainEqual(k);
		expect(keys).toContainEqual(['inventory', 'list']);
		expect(keys).toContainEqual(['inventory', 'product']);
	});
});
