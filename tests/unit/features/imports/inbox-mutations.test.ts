/**
 * Retry and Dismiss answer the row as its GET (ADR 0074): the answer fills the row's detail; a 204 reads it again.
 * Both re-read the inbox lists and "Complete your data" (its open-rows count changes). A retry also re-reads every
 * inbox row (Go lands the whole chain of rows that waited below it, not only the ones the answer names), the import
 * log (its counts move) and the records the row landed.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
const gw = vi.hoisted(() => ({ retryInboxRow: vi.fn(), dismissInboxRow: vi.fn() }));
vi.mock('#lib/features/imports/inbox/api.ts', () => gw);
vi.mock('#lib/features/imports/inbox/api', () => gw);

import { queryRoots } from '#lib/api/query-keys.ts';
import { importsKeys } from '#lib/features/imports/keys.ts';
import { dismissRow, inboxKeys, retryRow } from '#lib/features/imports/inbox/queries.ts';
import { fakeInboxRow } from '../../../support/fake/vitest.ts';

const ID = '00000000-0000-4000-8000-0000000000e1';
const CHILD = '00000000-0000-4000-8000-0000000000e2';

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

const run = (m: unknown, vars: unknown) =>
	(m as MutationObserver<unknown, Error, never>).mutate(vars as never);

describe('retryRow', () => {
	// the row a write is minted from (its id, kind and version), then what the write adds
	const ref = { id: ID, kind: 'products', version: 3 };
	const vars = { ...ref, payload: { source_key: 'P9', sku: 'PCM-2' } };

	it('answers the refetch, not a second call', async () => {
		const answer = fakeInboxRow({
			id: ID,
			kind: 'products',
			status: 'resolved',
			waiting_children: [{ id: CHILD, kind: 'batches', source_key: 'B1', status: 'resolved' }]
		});
		gw.retryInboxRow.mockResolvedValue(answer);
		await run(retryRow(), vars);
		expect(gw.retryInboxRow).toHaveBeenCalledWith(ID, { version: 3, payload: vars.payload });
		expect(h.qc.getQueryData(inboxKeys.row(ID))).toEqual(answer);
		expect(invalidated).not.toContainEqual(inboxKeys.row(ID));
		expect(invalidated).toContainEqual(inboxKeys.lists());
		// every row is read again, not only the waiting rows the answer names: Go lands the whole chain under them
		expect(invalidated).toContainEqual(inboxKeys.rows());
		expect(invalidated).toContainEqual([...queryRoots.completeness]);
		expect(invalidated).toContainEqual(importsKeys.lists());
		expect(invalidated).toContainEqual(importsKeys.details());
		// the product and the batch it unlocked landed: Stock re-reads them
		expect(invalidated).toContainEqual([...queryRoots.inventory]);
	});

	it('204 (null): the row is read again', async () => {
		gw.retryInboxRow.mockResolvedValue(null);
		await run(retryRow(), vars);
		expect(h.qc.getQueryData(inboxKeys.row(ID))).toBeUndefined();
		expect(invalidated).toContainEqual(inboxKeys.row(ID));
		expect(invalidated).toContainEqual([...queryRoots.completeness]);
	});

	it('says a row that is still to fix, and the waiting rows a race left open', async () => {
		gw.retryInboxRow.mockResolvedValue(fakeInboxRow({ id: ID, status: 'open' }));
		await run(retryRow(), vars);
		expect(toast.warning).toHaveBeenCalledWith('Still to fix: see why below', undefined);

		gw.retryInboxRow.mockResolvedValue({
			...fakeInboxRow({ id: ID, status: 'resolved', waiting_children: [] }),
			children_left_open: [CHILD]
		});
		await run(retryRow(), vars);
		expect(toast.warning).toHaveBeenLastCalledWith(
			'Imported. 1 waiting row is still open: retry it',
			undefined
		);
	});
});

describe('dismissRow', () => {
	it('the answer fills the row; the lists and Complete your data are read again', async () => {
		const answer = fakeInboxRow({ id: ID, status: 'dismissed', dismiss_reason: 'Not ours' });
		gw.dismissInboxRow.mockResolvedValue(answer);
		await run(dismissRow(), { id: ID, kind: 'products', version: 3, reason: 'Not ours' });
		expect(gw.dismissInboxRow).toHaveBeenCalledWith(ID, { version: 3, reason: 'Not ours' });
		expect(h.qc.getQueryData(inboxKeys.row(ID))).toEqual(answer);
		expect(invalidated).toContainEqual(inboxKeys.lists());
		expect(invalidated).toContainEqual([...queryRoots.completeness]);
		expect(invalidated).not.toContainEqual(inboxKeys.row(ID));
	});
});
