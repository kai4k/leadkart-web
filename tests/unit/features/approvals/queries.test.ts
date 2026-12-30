/**
 * The approvals reads: a box of one kind is its own list entry (so a tab switch never shows the other box's rows),
 * every page is read with the cursor and the signal, the detail waits for an id, and a refused decision re-reads the
 * request and the boxes (it is an answer about the request: decided by someone else, closed meanwhile).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';
import { ConflictError } from '#lib/api/api-errors.ts';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	query: undefined as undefined | (() => Record<string, unknown>),
	list: undefined as undefined | Record<string, unknown>
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (fn: () => Record<string, unknown>) => {
				h.query = fn;
				return {};
			}
		}
	)
);
vi.mock('#lib/hooks/index.ts', () => ({
	createInfiniteList: (o: Record<string, unknown>) => {
		h.list = o;
		return {};
	}
}));
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({
	listApprovals: vi.fn(),
	getApproval: vi.fn(),
	approveApproval: vi.fn(),
	rejectApproval: vi.fn(),
	withdrawApproval: vi.fn()
}));
vi.mock('#lib/features/approvals/api.ts', () => gw);
vi.mock('#lib/features/approvals/api', () => gw);

import {
	approvalQuery,
	approvalsList,
	approveApprovalMutation,
	rejectApprovalMutation,
	withdrawApprovalMutation
} from '#lib/features/approvals/queries.ts';
import { toast } from '#lib/components/ui/index.ts';

const ID = '00000000-0000-4000-8000-0000000000c1';

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	h.query = undefined;
	h.list = undefined;
});

/** The list's read as the list gets it (`createInfiniteList({ read })`): its key and page read for the current params. */
const listRead = () =>
	(
		h.list!.read as () => {
			queryKey: unknown[];
			queryFn: (c: { cursor?: string; signal: AbortSignal }) => Promise<unknown>;
		}
	)();

describe('approvalsList', () => {
	it('keys each box and kind on its own and follows both getters', () => {
		let box: 'to_decide' | 'mine' = 'to_decide';
		let kind: 'discount' | 'write_off' = 'discount';
		approvalsList(
			() => box,
			() => kind
		);
		const key = () => listRead().queryKey;
		expect(key()).toEqual(['approvals', 'list', 'to_decide', 'discount']);
		box = 'mine';
		kind = 'write_off';
		expect(key()).toEqual(['approvals', 'list', 'mine', 'write_off']);
	});

	it('reads each page with the box, kind, cursor and signal', async () => {
		approvalsList(
			() => 'mine',
			() => 'write_off'
		);
		gw.listApprovals.mockResolvedValue({ items: [], has_more: false });
		const signal = new AbortController().signal;
		await listRead().queryFn({
			cursor: 'c2',
			signal
		});
		expect(gw.listApprovals).toHaveBeenCalledWith(
			{ box: 'mine', kind: 'write_off', cursor: 'c2' },
			signal,
			undefined // no load transport: the page's own read
		);
	});

	it('is on unless the caller says the tab is not shown', () => {
		approvalsList(
			() => 'mine',
			() => 'discount'
		);
		expect((h.list!.enabled as () => boolean)()).toBe(true);
		approvalsList(
			() => 'mine',
			() => 'discount',
			() => false
		);
		expect((h.list!.enabled as () => boolean)()).toBe(false);
	});
});

describe('approvalQuery', () => {
	it('reads one request by the current id and waits without one', async () => {
		let id = ID;
		approvalQuery(() => id);
		const on = h.query!();
		expect(on.queryKey).toEqual(['approvals', 'detail', ID]);
		expect(on.enabled).toBe(true);
		const signal = new AbortController().signal;
		await (on.queryFn as (c: { signal: AbortSignal }) => Promise<unknown>)({ signal });
		expect(gw.getApproval).toHaveBeenCalledWith(ID, signal);
		id = '';
		expect(h.query!().enabled).toBe(false);
	});
});

describe.each([
	['approve', () => approveApprovalMutation(), gw.approveApproval, { id: ID }, 'Approved'],
	[
		'reject',
		() => rejectApprovalMutation(),
		gw.rejectApproval,
		{ id: ID, reason: 'Too thin' },
		'Rejected'
	],
	[
		'withdraw',
		() => withdrawApprovalMutation(),
		gw.withdrawApproval,
		{ id: ID },
		'Request withdrawn'
	]
])('%s refused', (_name, make, gwFn, vars, said) => {
	const run = () =>
		(make() as unknown as MutationObserver<unknown, Error, never>).mutate(vars as never);

	it('re-reads the request and the boxes, and says nothing', async () => {
		const invalidated: unknown[][] = [];
		vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
			invalidated.push([...(f?.queryKey ?? [])]);
			return Promise.resolve();
		});
		gwFn.mockRejectedValue(new ConflictError('decided'));
		await run().catch(() => undefined);
		expect(invalidated).toContainEqual(['approvals', 'detail', ID]);
		expect(invalidated).toContainEqual(['approvals', 'list']);
		expect(toast.success).not.toHaveBeenCalled();
	});

	it('says what was done once it is', async () => {
		gwFn.mockResolvedValue(null);
		await run();
		expect(toast.success).toHaveBeenCalledWith(said, undefined);
	});
});
