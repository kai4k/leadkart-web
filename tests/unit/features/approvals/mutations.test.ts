/**
 * A decision on a discount or write-off request (ADR 0074): the answer fills the request's detail, which is not
 * re-read; a 204 re-reads it. Every box re-reads, and so do the orders it changes and the Home's approvals card.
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
	approveApproval: vi.fn(),
	rejectApproval: vi.fn(),
	withdrawApproval: vi.fn()
}));
vi.mock('#lib/features/approvals/api.ts', () => gw);
vi.mock('#lib/features/approvals/api', () => gw);

import {
	approveApprovalMutation,
	rejectApprovalMutation,
	withdrawApprovalMutation
} from '#lib/features/approvals/queries.ts';
import { fakeApproval } from '../../../support/fake/vitest.ts';

const ID = '00000000-0000-4000-8000-0000000000c1';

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
	['approve', () => approveApprovalMutation(), gw.approveApproval, { id: ID }],
	['reject', () => rejectApprovalMutation(), gw.rejectApproval, { id: ID, reason: 'Too thin' }],
	['withdraw', () => withdrawApprovalMutation(), gw.withdrawApproval, { id: ID }]
])('%s', (_name, make, gwFn, vars) => {
	const run = () =>
		(make() as unknown as MutationObserver<unknown, Error, never>).mutate(vars as never);

	it('the request fills its detail, which is not re-read; the boxes, orders and Home are', async () => {
		const request = fakeApproval({ id: ID, kind: 'discount', state: 'approved' });
		gwFn.mockResolvedValue(request);
		await run();
		expect(h.qc.getQueryData(['approvals', 'detail', ID])).toEqual(request);
		expect(invalidated).not.toContainEqual(['approvals', 'detail', ID]);
		expect(invalidated).toContainEqual(['approvals', 'list']);
		expect(invalidated).toContainEqual(['orders']);
		expect(invalidated).toContainEqual(['home']);
	});

	it('204 (null): the detail is re-read too', async () => {
		gwFn.mockResolvedValue(null);
		await run();
		expect(h.qc.getQueryData(['approvals', 'detail', ID])).toBeUndefined();
		expect(invalidated).toContainEqual(['approvals', 'detail', ID]);
	});
});
