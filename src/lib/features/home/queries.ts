/**
 * Home query hook. `homeSummaryQuery` refetches every 60 s while the tab is in front, so the campus and the
 * numbers stay live without a manual refresh (the reference shows a "Live" stamp). An answer
 * about the access (Go's only 403 here is `tenant_scope_not_supported`; a member who may see nothing gets 200 with
 * `widgets: {}`) is final: it is not asked again every minute, nor on every return to the tab.
 */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/client.ts';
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

// Each read is one key and one call, shared by the card's query and the first screen the load reads (`first-screen.ts`).

/** The Purchase card's read. Its key is under Purchase's derived views, so every purchase write re-reads it. */
export const purchaseSummaryRead = (via?: LoadTransport) => ({
	queryKey: sharedKeys.purchaseSummary(),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getPurchaseSummary(signal, via)
});

/** The rep's reminders card's read. Its key is under the Leads reminders, so every reminder write re-reads it. */
export const myRemindersRead = (pageSize: number, via?: LoadTransport) => ({
	queryKey: sharedKeys.myReminders(pageSize),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getMyReminders(pageSize, signal, via)
});

/** One Home's summary. */
export const homeSummaryRead = (kind: HomeKind, via?: LoadTransport) => ({
	queryKey: homeKeys.summary(kind),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getHomeSummary(kind, signal, via)
});

/** Home's Purchase card. */
export function purchaseSummaryQuery() {
	return createQuery(() => ({ ...purchaseSummaryRead(), staleTime: 30_000 }));
}

/** The rep Home's reminders card. */
export function myRemindersQuery(pageSize: number) {
	return createQuery(() => myRemindersRead(pageSize));
}

export function homeSummaryQuery(getKind: () => HomeKind | null) {
	return createQuery(() => {
		const kind = getKind();
		return {
			...homeSummaryRead(kind ?? 'owner'),
			enabled: kind !== null,
			refetchInterval: homeRefetchInterval,
			refetchOnWindowFocus: (query) => homeRefetchInterval(query) !== false,
			staleTime: 30_000
		};
	});
}
