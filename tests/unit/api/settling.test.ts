/**
 * The shared settling poll (design X4E §10): how long to wait before asking a thing that is still moving again, and
 * the detail read that tells the lists when its status changed.
 */
import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
import { settlingDetailOptions, settlingPollDelay } from '#lib/api/settling.ts';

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
