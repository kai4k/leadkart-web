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
import type { LoadTransport } from '#lib/api/client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import { searchReady } from '#lib/utils/search-text.ts';
import * as api from './api';
import type { RegisterTenantRequest, TenantDto } from './types';

const tenantsKeys = {
	all: queryRoots.tenants,
	list: () => [...tenantsKeys.all, 'list'] as const
};

/** Companies whose slug, legal name or display name holds `q` (Go's search, one page of 20): the company typeahead. */
export function companySearchQuery(getQuery: () => string) {
	return createQuery(() => {
		const q = getQuery().trim();
		return {
			// under `list()`: a lifecycle change re-reads it with the rest
			queryKey: [...tenantsKeys.list(), 'search', q] as const,
			queryFn: async ({ signal }: { signal: AbortSignal }) =>
				(await api.listTenantsPage({ q, page_size: COMPANY_HITS }, signal)).items,
			enabled: searchReady(q),
			staleTime: 30_000
		};
	});
}
const COMPANY_HITS = 20;

/**
 * The companies as the list pane reads them: Go's keyset page (C3-3) with its `status` and `q`, the platform company
 * on top of the first page, more pages as the list scrolls. `getParams` is read reactively: another filter is another
 * list. Under `list()`, so a lifecycle change re-reads it with the rest. The chips' counts are its `meta`: Go sends
 * the whole platform's per status on every first page, whatever the filters, so they cost no request of their own.
 */
export function companiesList(
	getParams: () => CompaniesParams
): InfiniteList<TenantDto, api.TenantStatusCounts> {
	return createInfiniteList<TenantDto, api.TenantStatusCounts>({
		queryKey: () => companiesRead(getParams()).queryKey,
		queryFn: (ctx) => companiesRead(getParams()).queryFn(ctx)
	});
}
type CompaniesParams = Pick<api.ListTenantsParams, 'status' | 'q'>;

/** One filter's companies read: its key and its page read (the list, and the first screen a load reads). */
export const companiesRead = (params: CompaniesParams, via?: LoadTransport) => ({
	queryKey: [...tenantsKeys.list(), 'pages', params] as const,
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listTenantsPage({ ...params, cursor }, signal, via)
});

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
