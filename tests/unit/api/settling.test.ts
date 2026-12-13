/**
 * The shared settling poll (design X4E §10): how long to wait before asking a thing that is still moving again, and
 * the detail read that tells the lists when its status changed.
 */
import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
import { settlingDetailOptions, settlingPollDelay, settlingRefetch } from '#lib/api/settling.ts';

describe('settlingPollDelay', () => {
	it('is 2 s, then half as long again each read, at most 30 s', () => {
		expect(settlingPollDelay(true, 0)).toBe(2000);
		expect(settlingPollDelay(true, 1)).toBe(2000);
		expect(settlingPollDelay(true, 2)).toBe(3000);
		expect(settlingPollDelay(true, 3)).toBe(4500);
		expect(settlingPollDelay(true, 19)).toBe(30_000);
	});

	it('never goes past 20 reads', () => {
		expect(settlingPollDelay(true, 20)).toBe(false);
		expect(settlingPollDelay(true, 99)).toBe(false);
	});

	it('is false once the thing has settled', () => {
		expect(settlingPollDelay(false, 0)).toBe(false);
		expect(settlingPollDelay(false, 5)).toBe(false);
	});
});

describe('settlingDetailOptions', () => {
	const key = ['thing', 'detail', '1'] as const;
	type Thing = { status: string };

	function setup(reads: Thing[]) {
		const qc = new QueryClient();
		const onSettle = vi.fn();
		const read = vi.fn<(signal: AbortSignal) => Promise<Thing>>();
		for (const r of reads) read.mockResolvedValueOnce(r);
		const options = settlingDetailOptions<Thing>({
			qc,
			queryKey: key,
			read,
			statusOf: (t) => t.status,
			onSettle
		});
		const run = () => options.queryFn({ signal: new AbortController().signal });
		return { qc, onSettle, options, run };
	}

	it('carries the key it was given', () => {
		expect(setup([]).options.queryKey).toEqual(key);
	});

	it('never settles on the first read', async () => {
		const { run, onSettle } = setup([{ status: 'moving' }]);
		await expect(run()).resolves.toEqual({ status: 'moving' });
		expect(onSettle).not.toHaveBeenCalled();
	});

	it('settles once when a later read finds another status, with the fresh value', async () => {
		const { qc, run, onSettle } = setup([{ status: 'done' }, { status: 'done' }]);
		qc.setQueryData(key, { status: 'moving' });
		await run();
		expect(onSettle).toHaveBeenCalledTimes(1);
		expect(onSettle).toHaveBeenCalledWith(qc, { status: 'done' });
		qc.setQueryData(key, { status: 'done' });
		await run();
		expect(onSettle).toHaveBeenCalledTimes(1);
	});

	it('does not settle while the status is the same', async () => {
		const { qc, run, onSettle } = setup([{ status: 'moving' }]);
		qc.setQueryData(key, { status: 'moving' });
		await run();
		expect(onSettle).not.toHaveBeenCalled();
	});
});

describe('settlingRefetch: the read budget counts from when the thing last started moving', () => {
	const key = ['thing', 'detail', '2'] as const;
	type Thing = { status: string };
	const moving = (t: Thing | undefined) => t?.status === 'moving';

	function setup() {
		const qc = new QueryClient();
		const next = { value: { status: 'moving' } as Thing };
		const options = settlingDetailOptions<Thing>({
			qc,
			queryKey: key,
			read: () => Promise.resolve(next.value),
			statusOf: (t) => t.status,
			onSettle: () => {}
		});
		const refetch = settlingRefetch<Thing>(moving);
		// the first write creates the entry, as a first fetch would
		qc.setQueryData(key, { status: 'moving' });
		const query = () => qc.getQueryCache().find({ queryKey: key })!;
		/** One poll read: the queryFn runs, and its answer lands in the cache (what a fetch does). */
		const read = async (value: Thing = { status: 'moving' }) => {
			next.value = value;
			qc.setQueryData(key, await options.queryFn({ signal: new AbortController().signal }));
		};
		/** A write from outside a read (the answer of a send). */
		const write = (value: Thing = { status: 'moving' }) => qc.setQueryData(key, value);
		return { qc, read, write, delay: () => refetch(query() as never) };
	}

	it('backs off by the reads it made while the thing moves, and stops after 20', async () => {
		const { read, delay } = setup();
		await read();
		expect(delay()).toBe(2000);
		await read();
		expect(delay()).toBe(3000);
		await read();
		expect(delay()).toBe(4500);
		for (let i = 3; i < 20; i++) await read();
		expect(delay()).toBe(false);
	});

	it('a write is not a read: it gives the budget back, so a re-send after a long wait is watched in full', async () => {
		const { read, write, delay } = setup();
		for (let i = 0; i < 16; i++) await read();
		expect(delay()).toBe(settlingPollDelay(true, 16));
		write();
		expect(delay()).toBe(2000);
		await read();
		expect(delay()).toBe(2000);
		for (let i = 1; i < 19; i++) await read();
		expect(delay()).toBe(30_000);
		await read();
		expect(delay()).toBe(false);
	});

	it('starts afresh when the thing starts moving again', async () => {
		const { read, delay } = setup();
		for (let i = 0; i < 20; i++) await read();
		expect(delay()).toBe(false);
		await read({ status: 'failed' });
		expect(delay()).toBe(false);
		await read({ status: 'moving' });
		expect(delay()).toBe(2000);
	});

	it('is false while the thing is not moving', async () => {
		const { read, delay } = setup();
		await read({ status: 'done' });
		expect(delay()).toBe(false);
	});
});

describe('settlingRefetch: a re-read that runs because the entry was invalidated restarts the budget', () => {
	const key = ['thing', 'detail', '3'] as const;
	type Thing = { status: string };

	it('a 204 answer to a send re-reads the detail: that read is a restart, not one more read', async () => {
		const qc = new QueryClient();
		const options = settlingDetailOptions<Thing>({
			qc,
			queryKey: key,
			read: () => Promise.resolve({ status: 'moving' }),
			statusOf: (t) => t.status,
			onSettle: () => {}
		});
		const refetch = settlingRefetch<Thing>((t) => t?.status === 'moving');
		qc.setQueryData(key, { status: 'moving' });
		const query = () => qc.getQueryCache().find({ queryKey: key })!;
		const read = async () =>
			qc.setQueryData(key, await options.queryFn({ signal: new AbortController().signal }));
		for (let i = 0; i < 16; i++) await read();
		expect(refetch(query() as never)).toBe(settlingPollDelay(true, 16));
		// what `createResourceMutation` does on a 204: the written key is invalidated, and the detail is read again
		await qc.invalidateQueries({ queryKey: key, refetchType: 'none' });
		await read();
		expect(refetch(query() as never)).toBe(2000);
		await read();
		expect(refetch(query() as never)).toBe(2000);
	});

	it('counts nothing for an entry that is gone', async () => {
		const qc = new QueryClient();
		const options = settlingDetailOptions<Thing>({
			qc,
			queryKey: key,
			read: () => Promise.resolve({ status: 'moving' }),
			statusOf: (t) => t.status,
			onSettle: () => {}
		});
		await options.queryFn({ signal: new AbortController().signal });
		expect(qc.getQueryCache().find({ queryKey: key })).toBeUndefined();
	});
});
