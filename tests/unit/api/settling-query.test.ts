/**
 * The shared settling detail query (design X4E §10): one hook for a dispatch note, a goods receipt and a return. It reads
 * the document by its id (nothing without one), asks again, less often each time, only while the document is moving,
 * and a read that finds another status calls `onSettle` (never on the first read).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	queries: [] as Array<() => Record<string, unknown>>
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useQueryClient: () => h.qc,
	createQuery: (fn: () => Record<string, unknown>) => {
		h.queries.push(fn);
		return {};
	}
}));

import { createSettlingQuery } from '#lib/api/settling.ts';

type Doc = { status: string };
type Opts = {
	queryKey: readonly unknown[];
	queryFn: (c: { signal: AbortSignal }) => Promise<unknown>;
	refetchInterval: (q: never) => number | false;
	enabled: boolean;
};
const signal = new AbortController().signal;
const last = () => h.queries.at(-1)!() as unknown as Opts;
const key = ['thing', 'detail', 'x1'] as const;

const read = vi.fn<(id: string, signal: AbortSignal) => Promise<Doc>>();
const onSettle = vi.fn();
const make = (getId: () => string) =>
	createSettlingQuery<Doc>({
		getId,
		queryKey: (id) => ['thing', 'detail', id],
		read,
		statusOf: (d) => d.status,
		isMoving: (d) => d?.status === 'pending',
		onSettle
	});

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	h.queries = [];
});

async function step(o: Opts, status: string) {
	if (!h.qc.getQueryCache().find({ queryKey: key })) h.qc.setQueryData(key, { status });
	read.mockResolvedValueOnce({ status });
	h.qc.setQueryData(key, await o.queryFn({ signal }));
}
const poll = (o: Opts) => o.refetchInterval(h.qc.getQueryCache().find({ queryKey: key }) as never);

describe('createSettlingQuery', () => {
	it('passes staleTime through, and with poll off never asks again', () => {
		createSettlingQuery<Doc>({
			getId: () => 'x1',
			queryKey: (id) => ['thing', 'detail', id],
			read,
			statusOf: (d) => d.status,
			isMoving: () => true,
			onSettle,
			staleTime: 0,
			poll: false
		});
		const o = last() as unknown as Record<string, unknown>;
		expect(o.staleTime).toBe(0);
		expect(o.refetchInterval).toBeUndefined();
		make(() => 'x1');
		expect((last() as unknown as Record<string, unknown>).staleTime).toBeUndefined();
	});

	it('reads the document by its id through the gateway, and nothing without an id', async () => {
		make(() => 'x1');
		const o = last();
		expect(o.queryKey).toEqual(key);
		expect(o.enabled).toBe(true);
		read.mockResolvedValueOnce({ status: 'done' });
		await o.queryFn({ signal });
		expect(read).toHaveBeenCalledWith('x1', signal);
		make(() => '');
		expect(last().enabled).toBe(false);
	});

	it('is asked again, less often each time, only while the document is moving', async () => {
		make(() => 'x1');
		const o = last();
		await step(o, 'pending');
		expect(poll(o)).toBe(2000);
		await step(o, 'pending');
		await step(o, 'pending');
		expect(poll(o)).toBe(4500);
		await step(o, 'failed');
		expect(poll(o)).toBe(false);
	});

	it('settles when a read finds another status, and not on the first read or an unchanged one', async () => {
		make(() => 'x1');
		const o = last();
		await step(o, 'pending');
		await step(o, 'pending');
		expect(onSettle).not.toHaveBeenCalled();
		await step(o, 'done');
		expect(onSettle).toHaveBeenCalledOnce();
		expect(onSettle.mock.calls[0]![0]).toBe(h.qc);
		expect(onSettle.mock.calls[0]![1]).toEqual({ status: 'done' });
	});
});
