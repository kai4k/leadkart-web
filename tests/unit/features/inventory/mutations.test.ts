/**
 * Stock writes that fill what an import left missing (Task 14): a batch filled, or a medicine saved, re-reads the
 * medicine and the lists, and "Complete your data" (its counts change with every gap filled).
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
const gw = vi.hoisted(() => ({ fillBatch: vi.fn(), updateProduct: vi.fn() }));
vi.mock('#lib/features/inventory/api.ts', () => gw);
vi.mock('#lib/features/inventory/api', () => gw);

import { fillBatchMutation, updateProductMutation } from '#lib/features/inventory/queries.ts';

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

describe('filling what an import left missing', () => {
	it('a filled batch re-reads its medicine and "Complete your data"', async () => {
		gw.fillBatch.mockResolvedValue(null);
		await run(fillBatchMutation(), { productId: 'p1', batchId: 'b1', body: { mrp_paise: 100 } });
		expect(gw.fillBatch).toHaveBeenCalledWith('b1', { mrp_paise: 100 });
		expect(invalidated.some((k) => k.includes('p1'))).toBe(true);
		expect(invalidated).toContainEqual(['completeness']);
	});

	it('a saved medicine re-reads "Complete your data"', async () => {
		gw.updateProduct.mockResolvedValue(null);
		await run(updateProductMutation(), { id: 'p1', body: { hsn_code: '3004' } });
		expect(invalidated).toContainEqual(['completeness']);
	});
});
