/**
 * Home query hook. `homeSummaryQuery` refetches every 60 s while the tab is in front, so the campus and the
 * numbers stay live without a manual refresh (the reference shows a "Live" stamp). An answer
 * about the access (Go's only 403 here is `tenant_scope_not_supported`; a member who may see nothing gets 200 with
 * `widgets: {}`) is final: it is not asked again every minute, nor on every return to the tab.
 */
import { createQuery } from '@tanstack/svelte-query';
import { isTransientError } from '#lib/api/errors.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import * as api from './api.ts';
import type { HomeKind } from './schemas.ts';

const homeKeys = {
	summary: (kind: HomeKind) => [...queryRoots.home, 'summary', kind] as const
};

const LIVE_MS = 60_000;

/** Every minute while asking again may change the answer (it answered, or failed in a way that may pass). */
export function homeRefetchInterval(query: { state: { error: unknown } }): number | false {
	const { error } = query.state;
	return error === null || error === undefined || isTransientError(error) ? LIVE_MS : false;
}

/** Home's Purchase card. Its key is under Purchase's derived views, so every purchase write re-reads it. */
export function purchaseSummaryQuery() {
	return createQuery(() => ({
		queryKey: sharedKeys.purchaseSummary(),
		queryFn: ({ signal }) => api.getPurchaseSummary(signal),
		staleTime: 30_000
	}));
}

/** The rep Home's reminders card. Its key is under the Leads reminders, so every reminder write re-reads it. */
export function myRemindersQuery(pageSize: number) {
	return createQuery(() => ({
		queryKey: sharedKeys.myReminders(pageSize),
		queryFn: ({ signal }) => api.getMyReminders(pageSize, signal)
	}));
}

export function homeSummaryQuery(getKind: () => HomeKind | null) {
	return createQuery(() => {
		const kind = getKind();
		return {
			queryKey: homeKeys.summary(kind ?? 'owner'),
			enabled: kind !== null,
			queryFn: ({ signal }) => api.getHomeSummary(kind ?? 'owner', signal),
			refetchInterval: homeRefetchInterval,
			refetchOnWindowFocus: (query) => homeRefetchInterval(query) !== false,
			staleTime: 30_000
		};
	});
}
