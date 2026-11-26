/**
 * TanStack Query hooks for audit activity endpoints.
 */
import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
import * as api from './api';
import type { ActivityParams } from './api';

const activityKeys = {
	tenant: (tenantId: string, params?: ActivityParams) =>
		['activity', 'tenant', tenantId, params ?? {}] as const,
	me: (params?: ActivityParams) => ['activity', 'me', params ?? {}] as const
};

/** A company's feed; `params` (actor, from, to) is read reactively: a different filter is a different list. */
export function tenantActivityQuery(
	tenantId: () => string,
	params: () => ActivityParams | undefined = () => undefined
) {
	return createQuery(() => ({
		queryKey: activityKeys.tenant(tenantId(), params()),
		queryFn: ({ signal }) => api.listTenantActivity(tenantId(), params(), signal),
		enabled: Boolean(tenantId()),
		staleTime: 60_000,
		// a changed filter keeps the rows on screen until the new ones land
		placeholderData: keepPreviousData
	}));
}

export function myActivityQuery(params?: ActivityParams) {
	return createQuery(() => ({
		queryKey: activityKeys.me(params),
		queryFn: ({ signal }) => api.listMyActivity(params, signal),
		staleTime: 60_000
	}));
}
