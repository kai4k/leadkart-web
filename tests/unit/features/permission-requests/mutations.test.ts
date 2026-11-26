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
	approvePermissionRequest: vi.fn(),
	denyPermissionRequest: vi.fn(),
	cancelPermissionRequest: vi.fn()
}));
vi.mock('#lib/features/permission-requests/api.ts', () => gw);
vi.mock('#lib/features/permission-requests/api', () => gw);

import {
	approvePermissionRequestMutation,
	cancelPermissionRequestMutation,
	denyPermissionRequestMutation
} from '#lib/features/permission-requests/queries.ts';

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

// ADR 0074: a decision answers the request as GET returns it (it fills the detail) or 204 (the detail is re-read)
describe.each([
	[
		'approve',
		() => approvePermissionRequestMutation(),
		gw.approvePermissionRequest,
		{ id: 'p1', decision_reason: 'ok' }
	],
	[
		'deny',
		() => denyPermissionRequestMutation(),
		gw.denyPermissionRequest,
		{ id: 'p1', decision_reason: 'no' }
	],
	['cancel', () => cancelPermissionRequestMutation(), gw.cancelPermissionRequest, 'p1']
])('%s', (_name, make, gwFn, vars) => {
	const run = () =>
		(make() as unknown as MutationObserver<unknown, Error, never>).mutate(vars as never);

	it('the request fills its detail, which is not refetched; the lists and the queue are', async () => {
		const request = { id: 'p1', state: 'approved' };
		gwFn.mockResolvedValue(request);
		await run();
		expect(h.qc.getQueryData(['permission-requests', 'detail', 'p1'])).toEqual(request);
		expect(invalidated).not.toContainEqual(['permission-requests']);
		expect(invalidated).not.toContainEqual(['permission-requests', 'detail', 'p1']);
		expect(invalidated).toContainEqual(['permission-requests', 'list']);
		expect(invalidated).toContainEqual(['permission-requests', 'queue-item']);
	});

	it('204 (null): the detail is re-read too', async () => {
		gwFn.mockResolvedValue(null);
		await run();
		expect(h.qc.getQueryData(['permission-requests', 'detail', 'p1'])).toBeUndefined();
		expect(invalidated).toContainEqual(['permission-requests', 'detail', 'p1']);
	});
});
