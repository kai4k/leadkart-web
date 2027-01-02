/**
 * The inbox's writes. An edit and a dismissal answer the row as its GET (ADR 0074): the answer fills the row's detail;
 * a 204 reads it again. A retry goes to the owning module and answers that row's outcome (not the inbox row): it re-reads
 * the import root (every inbox list and row, the import log), "Complete your data" and the records it landed. The
 * inbox follows a write a moment later, so the row is polled (1 s, at most 10 s) until it changes. Save and retry is the
 * edit, then the retry at the version the edit made.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast }));
const gw = vi.hoisted(() => ({
	retryHeldRow: vi.fn(),
	editInboxRow: vi.fn(),
	dismissInboxRow: vi.fn(),
	getInboxRow: vi.fn()
}));
vi.mock('svelte', async (importOriginal) => ({
	...(await importOriginal<object>()),
	onDestroy: vi.fn()
}));
vi.mock('#lib/features/imports/inbox/api.ts', () => gw);
vi.mock('#lib/features/imports/inbox/api', () => gw);

import { ConflictError } from '#lib/api/api-errors.ts';
import { BulkRetryAnswer } from '#lib/api/generated/contract/purchase.ts';
import { InboxRow } from '#lib/api/generated/contract/imports.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInboxRowActions } from '#lib/features/imports/inbox/inbox.svelte.ts';
import {
	POLL,
	dismissRow,
	editRow,
	inboxKeys,
	pollRow,
	retryRow
} from '#lib/features/imports/inbox/queries.ts';
import { retryPayload } from '#lib/features/imports/inbox/view-models.ts';
import { fake, fakeInboxRow } from '../../../support/fake/vitest.ts';

const ID = '00000000-0000-4000-8000-0000000000e1';
const CHILD = '00000000-0000-4000-8000-0000000000e2';
const TWIN = '00000000-0000-4000-8000-0000000000e9';

let invalidated: unknown[][];
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	invalidated = [];
	vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
		invalidated.push([...(f?.queryKey ?? [])]);
		return Promise.resolve();
	});
});
afterEach(() => vi.useRealTimers());

const run = (m: unknown, vars: unknown) =>
	(m as MutationObserver<unknown, Error, never>).mutate(vars as never);

/** What a module answers of a retry: the row's outcome. */
const outcome = (state: 'created' | 'incomplete' | 'already_there' | 'to_fix') =>
	fake(BulkRetryAnswer, { import_id: ID, row_id: ID, result: { index: 0, state } });

describe('retryRow', () => {
	const vars = { id: ID, kind: 'products', version: 3, commandId: 'cmd-1' } as const;

	it("retry posts to the kind's retry path with a command id", async () => {
		gw.retryHeldRow.mockResolvedValue(outcome('created'));
		await run(retryRow(), vars);
		expect(gw.retryHeldRow).toHaveBeenCalledWith('products', { row_id: ID, version: 3 }, 'cmd-1');
	});

	it('re-reads the import root, Complete your data and what it landed; the answer is not a row', async () => {
		gw.retryHeldRow.mockResolvedValue(outcome('created'));
		await run(retryRow(), vars);
		expect(h.qc.getQueryData(inboxKeys.row(ID))).toBeUndefined();
		// the whole import root: every inbox list and row, not only the waiting rows (Go lands the whole chain under
		// them), and the import log (its counts move)
		expect(invalidated).toContainEqual([...queryRoots.imports]);
		expect(invalidated).toContainEqual([...queryRoots.completeness]);
		expect(invalidated).toContainEqual(inboxKeys.row(ID));
		// the product landed: Stock re-reads it
		expect(invalidated).toContainEqual([...queryRoots.inventory]);
	});

	it('says where the row landed, or that it is still to fix', async () => {
		gw.retryHeldRow.mockResolvedValue(outcome('to_fix'));
		await run(retryRow(), vars);
		expect(toast.warning).toHaveBeenCalledWith('Still to fix: see why below', undefined);

		gw.retryHeldRow.mockResolvedValue(outcome('created'));
		await run(retryRow(), vars);
		expect(toast.success).toHaveBeenLastCalledWith('Imported', undefined);
	});

	it('a stale version is read again, so the next press sends the new one', async () => {
		gw.retryHeldRow.mockRejectedValue(new ConflictError());
		await run(retryRow(), vars).catch(() => undefined);
		expect(invalidated).toContainEqual(inboxKeys.row(ID));
	});
});

/** What the edit mutation takes: the row as read (its id, kind and version) and the payload to send. */
const edit = (version: number, payload: Record<string, string>) =>
	Object.assign(fakeInboxRow({ id: ID, kind: 'products', version }), { payload });

describe('editRow', () => {
	it('the answer fills the row; a 204 reads it again', async () => {
		const answer = fakeInboxRow({ id: ID, kind: 'products', status: 'open', version: 4 });
		gw.editInboxRow.mockResolvedValue(answer);
		await run(editRow(), edit(3, { source_key: 'P9' }));
		expect(gw.editInboxRow).toHaveBeenCalledWith(ID, { version: 3, payload: { source_key: 'P9' } });
		expect(h.qc.getQueryData(inboxKeys.row(ID))).toEqual(answer);

		gw.editInboxRow.mockResolvedValue(null);
		h.qc.removeQueries({ queryKey: inboxKeys.row(ID) });
		await run(editRow(), edit(4, {}));
		expect(invalidated).toContainEqual(inboxKeys.row(ID));
	});
});

describe('dismissRow', () => {
	it('the answer fills the row; the lists and Complete your data are read again', async () => {
		const answer = fakeInboxRow({ id: ID, status: 'dismissed', dismiss_reason: 'Not ours' });
		gw.dismissInboxRow.mockResolvedValue(answer);
		const row = { id: ID, kind: 'products', version: 3 } as const;
		await run(dismissRow(), { ...row, reason: 'Not ours' });
		expect(gw.dismissInboxRow).toHaveBeenCalledWith(ID, { version: 3, reason: 'Not ours' });
		expect(h.qc.getQueryData(inboxKeys.row(ID))).toEqual(answer);
		expect(invalidated).toContainEqual(inboxKeys.lists());
		expect(invalidated).toContainEqual([...queryRoots.completeness]);
		expect(invalidated).not.toContainEqual(inboxKeys.row(ID));
	});
});

describe('the row actions', () => {
	const row = fakeInboxRow({
		id: ID,
		kind: 'batches',
		status: 'open',
		version: 3,
		source_key: 'B1',
		payload: { source_key: 'B1', batch_number: 'X1' }
	});
	const values = { batch_number: 'X2' };

	it('save and retry edits first, then retries at the new version', async () => {
		const order: string[] = [];
		gw.editInboxRow.mockImplementation(() => {
			order.push('edit');
			return Promise.resolve({ ...row, version: 4 });
		});
		gw.retryHeldRow.mockImplementation(() => {
			order.push('retry');
			return Promise.resolve(outcome('created'));
		});
		gw.getInboxRow.mockResolvedValue(row);
		const actions = createInboxRowActions();
		await actions.saveAndRetry(row, values, new Set(['batch_number']));
		expect(order).toEqual(['edit', 'retry']);
		expect(gw.editInboxRow).toHaveBeenCalledWith(ID, {
			version: 3,
			payload: retryPayload(row, values, new Set(['batch_number']))
		});
		// the retry is at the version the edit made, in the batch's own module
		expect(gw.retryHeldRow).toHaveBeenCalledWith(
			'batches',
			{ row_id: ID, version: 4 },
			expect.any(String)
		);
		expect(actions.result?.state).toBe('created');
	});

	it('an edit answered 204 retries at the next version', async () => {
		gw.editInboxRow.mockResolvedValue(null);
		gw.retryHeldRow.mockResolvedValue(outcome('created'));
		await createInboxRowActions().saveAndRetry(row, values, new Set());
		expect(gw.retryHeldRow).toHaveBeenCalledWith(
			'batches',
			{ row_id: ID, version: 4 },
			expect.any(String)
		);
	});

	it('an edit that fails retries nothing', async () => {
		gw.editInboxRow.mockRejectedValue(new ConflictError());
		const actions = createInboxRowActions();
		await expect(actions.saveAndRetry(row, values, new Set())).rejects.toBeInstanceOf(
			ConflictError
		);
		expect(gw.retryHeldRow).not.toHaveBeenCalled();
		expect(actions.result).toBeNull();
	});

	it('a 409 inbox_row_duplicate opens the twin', async () => {
		gw.editInboxRow.mockRejectedValue(
			new ConflictError(undefined, undefined, undefined, undefined, undefined, undefined, TWIN)
		);
		const actions = createInboxRowActions();
		await expect(actions.saveAndRetry(row, values, new Set())).rejects.toBeInstanceOf(
			ConflictError
		);
		expect(actions.twinId).toBe(TWIN);
	});

	it('the same press at the same version repeats its command id', async () => {
		gw.retryHeldRow.mockRejectedValueOnce(new Error('lost')).mockResolvedValue(outcome('created'));
		gw.getInboxRow.mockResolvedValue(row);
		const actions = createInboxRowActions();
		await actions.retry(row);
		await actions.retry(row);
		const ids = gw.retryHeldRow.mock.calls.map((call) => call[2]);
		expect(ids).toHaveLength(2);
		expect(ids[1]).toBe(ids[0]);
	});

	it('a plain retry that fails says why in one line', async () => {
		gw.retryHeldRow.mockRejectedValue(new ConflictError());
		const actions = createInboxRowActions();
		await actions.retry(row);
		expect(actions.failure).toBe('This row changed just now. It has been read again: try again.');
	});
});

describe('pollRow', () => {
	const open = fakeInboxRow({ id: ID, kind: 'batches', status: 'open', version: 4 });
	const from = open;

	it('the row polls until it is no longer open, at most 10 s', async () => {
		vi.useFakeTimers();
		gw.getInboxRow.mockResolvedValue(open);
		const done = pollRow(h.qc, from);
		await vi.advanceTimersByTimeAsync(POLL.forMs + 5000);
		await done;
		// one read a second, ten of them, then it gives up
		expect(gw.getInboxRow).toHaveBeenCalledTimes(POLL.forMs / POLL.everyMs);
		expect(invalidated).toEqual([]);
	});

	it('stops at the read that finds the status changed, and re-reads what the write touched', async () => {
		vi.useFakeTimers();
		const resolved = fakeInboxRow({
			id: ID,
			kind: 'batches',
			status: 'resolved',
			version: 5,
			waiting_children: [{ id: CHILD, kind: 'suppliers', source_key: 'S1', status: 'resolved' }]
		});
		gw.getInboxRow
			.mockResolvedValueOnce(open)
			.mockResolvedValueOnce(open)
			.mockResolvedValue(resolved);
		const done = pollRow(h.qc, from);
		await vi.advanceTimersByTimeAsync(3000);
		await done;
		expect(gw.getInboxRow).toHaveBeenCalledTimes(3);
		expect(invalidated).toContainEqual([...queryRoots.imports]);
		expect(invalidated).toContainEqual([...queryRoots.completeness]);
		// the batch and the supplier it waited for
		expect(invalidated).toContainEqual([...queryRoots.inventory]);
		expect(invalidated).toContainEqual([...queryRoots.purchase]);
	});

	it('ends quietly when the pane closes, or when the row cannot be read', async () => {
		vi.useFakeTimers();
		const closed = new AbortController();
		const done = pollRow(h.qc, from, closed.signal);
		closed.abort();
		await vi.advanceTimersByTimeAsync(POLL.everyMs);
		await done;
		expect(gw.getInboxRow).not.toHaveBeenCalled();

		gw.getInboxRow.mockRejectedValue(new Error('gone'));
		const gone = pollRow(h.qc, from);
		await vi.advanceTimersByTimeAsync(POLL.everyMs);
		await gone;
		expect(gw.getInboxRow).toHaveBeenCalledTimes(1);
	});
});

describe('the answer schemas', () => {
	it('no children_left_open in the answer schema', () => {
		expect(Object.keys(BulkRetryAnswer.shape)).toEqual(['import_id', 'row_id', 'result']);
		expect(JSON.stringify(Object.keys(InboxRow))).not.toContain('children_left_open');
		const row = fakeInboxRow({ id: ID });
		expect(row).not.toHaveProperty('children_left_open');
	});
});
