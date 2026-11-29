/**
 * Dispatch transitions (ADR 0074): the note fills its detail (a 204 re-reads it); the lists, the order (Go moves it)
 * and the stock (dispatching deducts it in the same transaction, ADR 0072) are re-read.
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
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({
	markDispatched: vi.fn(),
	markInTransit: vi.fn(),
	markDelivered: vi.fn(),
	markFailed: vi.fn()
}));
vi.mock('#lib/features/dispatch/api.ts', () => gw);
vi.mock('#lib/features/dispatch/api', () => gw);

import {
	markDeliveredMutation,
	markDispatchedMutation,
	markFailedMutation,
	markInTransitMutation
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
	['dispatch', () => markDispatchedMutation(), gw.markDispatched, { id: 'n1', docket: 'D-1' }],
	['in transit', () => markInTransitMutation(), gw.markInTransit, 'n1'],
	['delivered', () => markDeliveredMutation(), gw.markDelivered, 'n1'],
	['failed', () => markFailedMutation(), gw.markFailed, { id: 'n1', reason: 'Shop shut' }]
])('%s', (_name, make, gwFn, vars) => {
	const run = () =>
		(make() as unknown as MutationObserver<unknown, Error, never>).mutate(vars as never);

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

	it(`${_name === 'dispatch' ? 'dispatching re-reads' : 'a step that moves no stock leaves'} the stock`, async () => {
		gwFn.mockResolvedValue({ id: 'n1', order_id: 'o1' });
		await run();
		const stock = invalidated.filter((k) => k[0] === 'inventory');
		if (_name === 'dispatch') {
			expect(stock).toContainEqual(['inventory', 'list']);
			expect(stock).toContainEqual(['inventory', 'product']);
			// the reference data (categories, GST rates) did not change
			expect(stock).not.toContainEqual(['inventory']);
		} else expect(stock).toEqual([]);
	});
});
