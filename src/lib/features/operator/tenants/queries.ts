/**
 * TanStack Query hooks for the operator-side tenant surface.
 *
 * Cache discipline (TanStack canon):
 *   - Mutations invalidate the list; auto-refetch repopulates.
 *   - No manual cross-query setQueryData seeding.
 *   - No optimistic rollback dance — invalidate + refetch is simpler
 *     and the network round-trip is fast enough to skip.
 *   - Toasts in the mutation hook, not the calling component.
 *   - Lifecycle calls (suspend, activate) are made inside the company's scope only: Go asks
 *     LeadKart staff for their reason on `/tenants/{id}/...` too, and the BFF sends it from the
 *     scope cookie (ADR 0076 P3; tests/unit/contract/path-door-callers.test.ts pins the callers).
 *     The scope tree's tenant comes from a server load, so they also run `refreshAll()`.
 *
 * Active-tenant resolution is now server-side: the /operator/scope/*
 * layout reads the lk_op_tenant cookie and fetches the canonical
 * TenantDto via +layout.server.ts. There is no client-side
 * tenantBySlugQuery — the slug never appears in a browser URL.
 */
import type { OneShot } from '#lib/utils/one-shot.ts';
import { createQuery } from '@tanstack/svelte-query';
import { refreshAll } from '$app/navigation';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { RegisterTenantRequest, TenantDto } from './types';

const tenantsKeys = {
	all: queryRoots.tenants,
	list: () => [...tenantsKeys.all, 'list'] as const
};

export function tenantsListQuery() {
	return createQuery(() => ({
		queryKey: tenantsKeys.list(),
		queryFn: ({ signal }) => api.listTenants(signal)
	}));
}

/**
 * The companies as the list pane reads them: Go's keyset page (C3-3) with its `status` and `q`, the platform company
 * on top of the first page, more pages as the list scrolls. `getParams` is read reactively: another filter is another
 * list. Under `list()`, so a lifecycle change re-reads it with the rest.
 */
export function companiesList(
	getParams: () => Pick<api.ListTenantsParams, 'status' | 'q'>
): InfiniteList<TenantDto> {
	return createInfiniteList<TenantDto>({
		queryKey: () => [...tenantsKeys.list(), 'pages', getParams()] as const,
		queryFn: async ({ cursor, signal }) =>
			(await api.listTenantsPage({ ...getParams(), cursor }, signal)).page
	});
}

/** The chips' counts: the whole platform per status, whatever the filters (the first page, cut to one row). */
export function companyStatusCountsQuery() {
	return createQuery(() => ({
		queryKey: [...tenantsKeys.list(), 'counts'] as const,
		queryFn: async ({ signal }) =>
			(await api.listTenantsPage({ page_size: 1 }, signal)).counts ?? null,
		staleTime: 30_000
	}));
}

export function registerTenantMutation() {
	return createResourceMutation({
		// the variables hold a one-shot holder: the admin's password does not stay in the mutation cache
		fn: (req: OneShot<RegisterTenantRequest>) => api.registerTenant(req.take()),
		invalidate: () => [tenantsKeys.all],
		successToast: 'Tenant registered',
		// CreateTenantDrawer shows the error in its form banner.
		inlineErrors: true
	});
}

/**
 * Shared by the lifecycle hooks, which the operator scope tree alone uses: invalidate the tenants
 * list and reload the tree's server data (its tenant comes from a server load).
 */
function lifecycleMutation<TVars extends { id: string } | string>(
	fn: (vars: TVars) => Promise<TenantDto | null>,
	successToast: string,
	inlineErrors = false
) {
	return createResourceMutation({
		fn,
		// No query reads a tenant's detail key (the scope tree gets its tenant from a server load, refreshed below),
		// so the answer is not cached anywhere: the lists are re-read and the scope tree reloads its server data.
		invalidate: () => [tenantsKeys.list()],
		successToast,
		inlineErrors,
		onSuccess: () => refreshAll()
	});
}

export function suspendTenantMutation() {
	return lifecycleMutation(
		({ id, reason }: { id: string; reason: string }) => api.suspendTenant(id, { reason }),
		'Tenant suspended',
		true
	);
}

export function activateTenantMutation() {
	return lifecycleMutation((id: string) => api.activateTenant(id), 'Tenant activated');
}
