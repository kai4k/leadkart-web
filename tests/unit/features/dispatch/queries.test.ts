/**
 * The note's detail read: it is asked again while Go's saga is dispatching, and a read that finds the note settled
 * re-reads the lists, its order and the stock (the press no longer does, X4E-4).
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
vi.mock('#lib/hooks/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createInfiniteList: () => ({})
}));
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({ getConsignmentNote: vi.fn() }));
vi.mock('#lib/features/dispatch/api.ts', () => gw);
vi.mock('#lib/features/dispatch/api', () => gw);

import { consignmentNoteQuery } from '#lib/features/dispatch/queries.ts';
import { fakeConsignmentNote } from '../../../support/fake/vitest.ts';

type Opts = {
	queryKey: readonly unknown[];
	queryFn: (c: { signal: AbortSignal }) => Promise<unknown>;
	refetchInterval: (q: never) => number | false;
	enabled: boolean;
};
const signal = new AbortController().signal;
const last = () => h.queries.at(-1)!() as unknown as Opts;
const key = ['dispatch', 'detail', 'n1'] as const;
const ORDER = '00000000-0000-4000-8000-0000000000b1';

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	h.queries = [];
});

const note = (status: string) => fakeConsignmentNote({ order_id: ORDER, status: status as never });

/** One poll read: the queryFn runs and its answer lands in the cache, as a fetch does. */
async function read(o: Opts, status: string) {
	if (!h.qc.getQueryCache().find({ queryKey: key })) h.qc.setQueryData(key, note(status));
	gw.getConsignmentNote.mockResolvedValueOnce(
		fakeConsignmentNote({ order_id: ORDER, status: status as never })
	);
	h.qc.setQueryData(key, await o.queryFn({ signal }));
}
const poll = (o: Opts) => o.refetchInterval(h.qc.getQueryCache().find({ queryKey: key }) as never);

describe('consignmentNoteQuery', () => {
	it('reads the note by its id, and nothing without one', () => {
		consignmentNoteQuery(() => 'n1');
		expect(last().queryKey).toEqual(key);
		expect(last().enabled).toBe(true);
		consignmentNoteQuery(() => '');
		expect(last().enabled).toBe(false);
	});

	it('is asked again, less often each time, only while the note is dispatching', async () => {
		consignmentNoteQuery(() => 'n1');
		const o = last();
		await read(o, 'dispatching');
		expect(poll(o)).toBe(2000);
		await read(o, 'dispatching');
		await read(o, 'dispatching');
		expect(poll(o)).toBe(4500);
		await read(o, 'dispatched');
		expect(poll(o)).toBe(false);
	});

	it('gives a Try again the full budget back, however long the page was open', async () => {
		consignmentNoteQuery(() => 'n1');
		const o = last();
		for (let i = 0; i < 17; i++) await read(o, 'dispatching');
		// the answer of the press is written into the detail: not a read
		h.qc.setQueryData(key, fakeConsignmentNote({ order_id: ORDER, status: 'dispatching' }));
		expect(poll(o)).toBe(2000);
	});

	it('re-reads the lists, the order and the stock when a read finds the note settled, and not before', async () => {
		const spy = vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
		consignmentNoteQuery(() => 'n1');
		const o = last();
		await read(o, 'dispatching');
		await read(o, 'dispatching');
		expect(spy).not.toHaveBeenCalled();
		await read(o, 'dispatched');
		const keys = spy.mock.calls.map((c) => c[0]?.queryKey);
		expect(keys).toContainEqual(['dispatch', 'list']);
		expect(keys).toContainEqual(['orders', 'order', ORDER]);
		expect(keys).toContainEqual(['inventory', 'list']);
		expect(keys).toContainEqual(['inventory', 'product']);
	});
});
