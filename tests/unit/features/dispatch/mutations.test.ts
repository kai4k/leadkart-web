/**
 * Dispatch transitions (ADR 0074): the note fills its detail (a 204 re-reads it); the lists, the order (Go moves it)
 * are re-read. The stock moves when the saga settles (X4E-4), so only the settle re-reads it.
 */
import { fakeConsignmentNote } from '../../../support/fake/vitest.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';
import { ConflictError } from '#lib/api/api-errors.ts';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({
	markDispatched: vi.fn(),
	markInTransit: vi.fn(),
	markDelivered: vi.fn(),
	markFailed: vi.fn(),
	recordEwayBill: vi.fn()
}));
vi.mock('#lib/features/dispatch/api.ts', () => gw);
vi.mock('#lib/features/dispatch/api', () => gw);

import {
	dispatchSettled,
	markDeliveredMutation,
	markDispatchedMutation,
	markFailedMutation,
	markInTransitMutation,
	recordEwayBillMutation
} from '#lib/features/dispatch/queries.ts';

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

describe.each([
	[
		'dispatch',
		() => markDispatchedMutation(),
		gw.markDispatched,
		{ id: 'n1', docket: 'D-1', commandId: 'c1' }
	],
	['in transit', () => markInTransitMutation(), gw.markInTransit, { id: 'n1', commandId: 'c1' }],
	['delivered', () => markDeliveredMutation(), gw.markDelivered, { id: 'n1', commandId: 'c1' }],
	[
		'failed',
		() => markFailedMutation(),
		gw.markFailed,
		{ id: 'n1', reason: 'Shop shut', commandId: 'c1' }
	]
])('%s', (_name, make, gwFn, vars) => {
	const run = () => (make() as unknown as MutationObserver<unknown, Error, unknown>).mutate(vars);

	it('fills the detail and re-reads the lists and its own order, never every cached order (FA-M10)', async () => {
		const note = { id: 'n1', order_id: 'o1', status: 'dispatched' };
		gwFn.mockResolvedValue(note);
		await run();
		expect(h.qc.getQueryData(['dispatch', 'detail', 'n1'])).toEqual(note);
		expect(invalidated).toContainEqual(['dispatch', 'list']);
		expect(invalidated).toContainEqual(['orders', 'order-list']);
		expect(invalidated).toContainEqual(['orders', 'order', 'o1']);
		expect(invalidated).not.toContainEqual(['orders']);
	});

	it('204 (null): the detail is re-read, and so is every cached order (the order is not known)', async () => {
		gwFn.mockResolvedValue(null);
		await run();
		expect(invalidated).toContainEqual(['dispatch', 'detail', 'n1']);
		expect(invalidated).toContainEqual(['orders', 'order']);
		expect(invalidated).not.toContainEqual(['orders']);
	});

	it('leaves the stock: it moves when the saga settles, not on the press', async () => {
		gwFn.mockResolvedValue({ id: 'n1', order_id: 'o1' });
		await run();
		expect(invalidated.filter((k) => k[0] === 'inventory')).toEqual([]);
	});
});

describe('a note that settles', () => {
	it('re-reads the lists, its order and the stock', () => {
		dispatchSettled(h.qc, fakeConsignmentNote({ id: 'n1', order_id: 'o1' }, { lenient: true }));
		expect(invalidated).toContainEqual(['dispatch', 'list']);
		expect(invalidated).toContainEqual(['orders', 'order-list']);
		expect(invalidated).toContainEqual(['orders', 'order', 'o1']);
		expect(invalidated).toContainEqual(['inventory', 'list']);
		expect(invalidated).toContainEqual(['inventory', 'product']);
		// the reference data (categories, GST rates) did not change
		expect(invalidated).not.toContainEqual(['inventory']);
	});
});

describe('a dispatch answered 409 (dispatch_in_progress, a note that moved meanwhile)', () => {
	it('re-reads the note, so the screen shows where it is and Try again goes away', async () => {
		gw.markDispatched.mockRejectedValue(
			new ConflictError(undefined, undefined, 'dispatch_in_progress')
		);
		await (markDispatchedMutation() as unknown as MutationObserver<unknown, Error, unknown>)
			.mutate({ id: 'n1', docket: 'D-1', commandId: 'c1' })
			.catch(() => undefined);
		expect(invalidated).toContainEqual(['dispatch', 'detail', 'n1']);
	});
});

describe('a step pressed on a note withdrawn meanwhile (409 invalid_status_transition)', () => {
	it.each([
		['in transit', () => markInTransitMutation(), gw.markInTransit, { id: 'n1', commandId: 'c1' }],
		['delivered', () => markDeliveredMutation(), gw.markDelivered, { id: 'n1', commandId: 'c1' }],
		[
			'failed',
			() => markFailedMutation(),
			gw.markFailed,
			{ id: 'n1', reason: 'Shop shut', commandId: 'c1' }
		]
	])('%s reads the note again, which then offers nothing', async (_name, make, gwFn, vars) => {
		gwFn.mockRejectedValue(new ConflictError(undefined, undefined, 'invalid_status_transition'));
		await (make() as unknown as MutationObserver<unknown, Error, unknown>)
			.mutate(vars)
			.catch(() => undefined);
		expect(invalidated).toContainEqual(['dispatch', 'detail', 'n1']);
	});
});

describe('saving an e-way bill', () => {
	const vars = { id: 'n1', body: { number: '123456789012' } };
	const run = () =>
		(recordEwayBillMutation() as unknown as MutationObserver<unknown, Error, unknown>).mutate(vars);

	it('fills the detail and re-reads the lists, not the order', async () => {
		const note = { id: 'n1', order_id: 'o1' };
		gw.recordEwayBill.mockResolvedValue(note);
		await run();
		expect(gw.recordEwayBill).toHaveBeenCalledWith('n1', vars.body);
		expect(h.qc.getQueryData(['dispatch', 'detail', 'n1'])).toEqual(note);
		expect(invalidated).toContainEqual(['dispatch', 'list']);
		expect(invalidated.filter((k) => k[0] === 'orders')).toEqual([]);
	});

	it('reads the note again when Go refuses (it was closed meanwhile)', async () => {
		gw.recordEwayBill.mockRejectedValue(new ConflictError(undefined, undefined, 'note_closed'));
		await run().catch(() => undefined);
		expect(invalidated).toContainEqual(['dispatch', 'detail', 'n1']);
	});
});
