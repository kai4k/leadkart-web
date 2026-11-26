import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({
	registerTenant: vi.fn(),
	suspendTenant: vi.fn(),
	activateTenant: vi.fn()
}));
const nav = vi.hoisted(() => ({ refreshAll: vi.fn(() => Promise.resolve()) }));
vi.mock('$app/navigation', () => nav);
vi.mock('#lib/features/operator/tenants/api.ts', () => gw);
vi.mock('#lib/features/operator/tenants/api', () => gw);

import {
	activateTenantMutation,
	registerTenantMutation,
	suspendTenantMutation
} from '#lib/features/operator/tenants/queries.ts';

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
});

type Run = { mutate: (vars: never) => Promise<void> };

describe('tenant mutations', () => {
	it('register shows its error in the drawer banner, so the global toast is skipped', () => {
		const m = registerTenantMutation() as unknown as { options: { meta?: object } };
		expect(m.options.meta).toEqual({ skipErrorToast: true });
	});

	describe('lifecycle mutations', () => {
		let invalidated: unknown[][];
		beforeEach(() => {
			invalidated = [];
			vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
				invalidated.push([...(f?.queryKey ?? [])]);
				return Promise.resolve();
			});
			gw.suspendTenant.mockResolvedValue(undefined);
			gw.activateTenant.mockResolvedValue(undefined);
		});
		const suspend = () =>
			suspendTenantMutation() as unknown as MutationObserver<
				void,
				Error,
				{ id: string; reason: string }
			>;

		// No query reads a tenant's detail key (the scope tree gets its tenant from a server load), so nothing is
		// written or invalidated there: only the lists are re-read, and the answer is not cached under a dead key.
		it('the tenant it answers is not cached under a detail key nobody reads; the lists are re-read', async () => {
			window.history.pushState({}, '', '/operator/tenants');
			gw.suspendTenant.mockResolvedValue({ id: 't1', status: 'suspended' });
			await suspend().mutate({ id: 't1', reason: 'x' });
			expect(h.qc.getQueryData(['tenants', 'detail', 't1'])).toBeUndefined();
			expect(invalidated).toEqual([['tenants', 'list']]);
		});
		it('a 204 (null) re-reads the lists only', async () => {
			window.history.pushState({}, '', '/operator/tenants');
			gw.suspendTenant.mockResolvedValue(null);
			await suspend().mutate({ id: 't1', reason: 'x' });
			expect(invalidated).toEqual([['tenants', 'list']]);
		});
		it('inside the scope tree the server-loaded tenant is refreshed', async () => {
			window.history.pushState({}, '', '/operator/scope/settings');
			await suspend().mutate({ id: 't1', reason: 'x' });
			expect(nav.refreshAll).toHaveBeenCalledTimes(1);
		});
		it('outside the scope tree nothing is refreshed', async () => {
			window.history.pushState({}, '', '/operator/tenants');
			await suspend().mutate({ id: 't1', reason: 'x' });
			const activate = activateTenantMutation() as unknown as MutationObserver<void, Error, string>;
			await activate.mutate('t1');
			expect(nav.refreshAll).not.toHaveBeenCalled();
		});

		it.each([
			['activate', (vars: never) => (activateTenantMutation() as never as Run).mutate(vars), 't1']
		])(
			'%s refreshes the server-loaded tenant inside the scope tree only',
			async (_n, run, vars) => {
				window.history.pushState({}, '', '/operator/tenants');
				await run(vars as never);
				expect(nav.refreshAll).not.toHaveBeenCalled();
				window.history.pushState({}, '', '/operator/scope/profile');
				await run(vars as never);
				expect(nav.refreshAll).toHaveBeenCalledTimes(1);
				expect(invalidated).toEqual([
					['tenants', 'list'],
					['tenants', 'list']
				]);
			}
		);
	});
});
