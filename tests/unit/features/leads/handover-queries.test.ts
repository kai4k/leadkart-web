/**
 * The leads handover queries (ADR 0076/0077): the reads wait for an assignee, and both bulk writes send the right
 * Go request (named ids, everything of a leaver, or a whole earlier book), re-read the leads and tasks, and keep
 * their 422 inline. A batch that moved before an error still re-reads what is on screen.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InfiniteListOptions } from '#lib/hooks/use-infinite-list.svelte.ts';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	queries: [] as Array<() => Record<string, unknown>>,
	lists: [] as InfiniteListOptions<unknown>[]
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
	createInfiniteList: (o: InfiniteListOptions<unknown>) => {
		h.lists.push(o);
		return {};
	}
}));
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({
	listLeadsOf: vi.fn(),
	handoverSummary: vi.fn(),
	bulkAssign: vi.fn()
}));
vi.mock('#lib/features/leads/handover/api.ts', () => gw);
vi.mock('#lib/features/leads/handover/api', () => gw);

import { ApiError } from '#lib/api/api-errors.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { movedBeforeError } from '#lib/api/bulk-transfer.ts';
import { BulkAssignLeadsResponse } from '#lib/api/generated/index.ts';
import { fake } from '../../../support/fake/vitest.ts';
import {
	bookAssignMutation,
	bulkAssignMutation,
	handoverLeadsInfiniteQuery,
	handoverSummaryQuery
} from '#lib/features/leads/handover/queries.ts';

const signal = new AbortController().signal;
const done = (assigned: number, remaining = 0) =>
	fake(BulkAssignLeadsResponse, { assigned, skipped: [], remaining });
const ROOTS = [queryRoots.crmLeads, queryRoots.tasks];

let invalidated: unknown[][];
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	h.queries = [];
	h.lists = [];
	invalidated = [];
	vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
		invalidated.push([...(f?.queryKey ?? [])]);
		return Promise.resolve();
	});
});

describe('the reads', () => {
	it("the leaver's leads are read for the current assignee and not without one", async () => {
		let who = 'm1';
		handoverLeadsInfiniteQuery(() => who);
		const o = h.lists[0]!;
		expect(o.read().queryKey).toEqual([...queryRoots.crmLeads, 'handover', 'leads', 'm1']);
		expect(o.enabled!()).toBe(true);
		await o.read().queryFn({ cursor: 'c2', signal } as never);
		expect(gw.listLeadsOf).toHaveBeenCalledWith('m1', { cursor: 'c2' }, signal);
		who = '';
		expect(o.enabled!()).toBe(false);
	});

	it('the summary sits under the handover keys and is off without an assignee', async () => {
		handoverSummaryQuery(() => 'm1');
		const o = h.queries[0]!() as unknown as {
			queryKey: unknown[];
			enabled: boolean;
			queryFn: (c: { signal: AbortSignal }) => unknown;
		};
		expect(o.queryKey).toEqual([...queryRoots.crmLeads, 'handover', 'summary', 'm1']);
		expect(o.enabled).toBe(true);
		await o.queryFn({ signal });
		expect(gw.handoverSummary).toHaveBeenCalledWith('m1', signal);
		handoverSummaryQuery(() => '');
		expect((h.queries[1]!() as { enabled: boolean }).enabled).toBe(false);
	});
});

type Row = MutationObserver<unknown, Error, never>;
const run = (m: unknown, vars: unknown) => (m as Row).mutate(vars as never);

describe('bulkAssignMutation', () => {
	it('named leads go to Go as lead_ids', async () => {
		gw.bulkAssign.mockResolvedValue(done(2));
		await run(bulkAssignMutation(), { ids: ['a', 'b'], to: 'm2', reason: 'left' });
		expect(gw.bulkAssign).toHaveBeenCalledWith({
			lead_ids: ['a', 'b'],
			to_assignee_membership_id: 'm2',
			reason: 'left'
		});
	});

	it('everything of a leaver goes as from_assignee_membership_id, batch by batch until none remain', async () => {
		gw.bulkAssign.mockResolvedValueOnce(done(500, 20)).mockResolvedValueOnce(done(20, 0));
		await run(bulkAssignMutation(), { from: 'm1', to: 'm2', reason: 'left' });
		expect(gw.bulkAssign).toHaveBeenCalledTimes(2);
		expect(gw.bulkAssign).toHaveBeenLastCalledWith({
			from_assignee_membership_id: 'm1',
			to_assignee_membership_id: 'm2',
			reason: 'left'
		});
	});

	it('re-reads the leads and the tasks that follow them', async () => {
		gw.bulkAssign.mockResolvedValue(done(1));
		await run(bulkAssignMutation(), { ids: ['a'], to: 'm2', reason: 'left' });
		for (const root of ROOTS) expect(invalidated).toContainEqual([...root]);
	});

	it('a failure after a batch moved leads still re-reads what is on screen; a first-batch failure does not', async () => {
		const m = bulkAssignMutation() as unknown as Row;
		const moved = new ApiError(500);
		gw.bulkAssign.mockResolvedValueOnce(done(500, 10)).mockRejectedValueOnce(moved);
		await expect(m.mutate({ from: 'm1', to: 'm2', reason: 'x' } as never)).rejects.toBe(moved);
		expect(movedBeforeError(moved)).toBe(500);
		expect(invalidated).toContainEqual([...queryRoots.crmLeads]);

		invalidated = [];
		gw.bulkAssign.mockRejectedValueOnce(new ApiError(500));
		await expect(m.mutate({ from: 'm1', to: 'm2', reason: 'x' } as never)).rejects.toBeInstanceOf(
			ApiError
		);
		expect(invalidated).toEqual([]);
	});
});

describe('bookAssignMutation', () => {
	it('hands a whole earlier book on by its hand-over id', async () => {
		gw.bulkAssign.mockResolvedValue(done(7));
		await run(bookAssignMutation(), { from: 'batch-9', to: 'm2', reason: 'left' });
		expect(gw.bulkAssign).toHaveBeenCalledWith({
			from_batch_id: 'batch-9',
			to_assignee_membership_id: 'm2',
			reason: 'left'
		});
		for (const root of ROOTS) expect(invalidated).toContainEqual([...root]);
	});

	it('with no hand-over id sends an empty one for Go to refuse, never a member id', async () => {
		gw.bulkAssign.mockResolvedValue(done(0));
		await run(bookAssignMutation(), { ids: ['a'], to: 'm2', reason: 'x' });
		expect(gw.bulkAssign).toHaveBeenCalledWith(expect.objectContaining({ from_batch_id: '' }));
	});
});
