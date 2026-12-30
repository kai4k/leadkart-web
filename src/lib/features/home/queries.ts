/**
 * Home query hook. `homeSummaryQuery` refetches every 60 s while the tab is in front, so the campus and the
 * numbers stay live without a manual refresh (the reference shows a "Live" stamp). An answer
 * about the access (Go's only 403 here is `tenant_scope_not_supported`; a member who may see nothing gets 200 with
 * `widgets: {}`) is final: it is not asked again every minute, nor on every return to the tab.
 */
import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { isTransientError } from '#lib/api/api-errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import * as api from './api.ts';
import type { HomePeriod } from './home-date-period.ts';
import type { HomeKind, HomeLayoutDto } from './schemas.ts';

const homeKeys = {
	/** Every period of one Home: what a layout change re-reads. */
	summaries: (kind: HomeKind) => [...queryRoots.home, 'summary', kind] as const,
	summary: (kind: HomeKind, period: HomePeriod) =>
		[...queryRoots.home, 'summary', kind, period] as const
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
export const homeSummaryRead = (kind: HomeKind, period: HomePeriod, via?: LoadTransport) => ({
	queryKey: homeKeys.summary(kind, period),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getHomeSummary(kind, period, signal, via)
});

/** Home's Purchase card. */
export function purchaseSummaryQuery() {
	return createQuery(() => ({ ...purchaseSummaryRead(), staleTime: 30_000 }));
}

/** The rep Home's reminders card. */
export function myRemindersQuery(pageSize: number) {
	return createQuery(() => myRemindersRead(pageSize));
}

export function homeSummaryQuery(
	getKind: () => HomeKind | null,
	getPeriod: () => HomePeriod = () => 'this_month'
) {
	return createQuery(() => {
		const kind = getKind();
		return {
			...homeSummaryRead(kind ?? 'owner', getPeriod()),
			enabled: kind !== null,
			// another period keeps the board on screen while it is read
			placeholderData: keepPreviousData,
			refetchInterval: homeRefetchInterval,
			refetchOnWindowFocus: (query) => homeRefetchInterval(query) !== false,
			staleTime: 30_000
		};
	});
}

/** Saves the member's layout. A 409 re-reads the summary, so the open draft says it was changed elsewhere. */
export function saveHomeLayoutMutation() {
	return createResourceMutation<
		{ kind: HomeKind; body: Pick<HomeLayoutDto, 'lanes' | 'hidden' | 'version'> },
		HomeLayoutDto
	>({
		fn: ({ kind, body }) => api.putHomeLayout(kind, body),
		invalidate: ({ kind }) => [homeKeys.summaries(kind)],
		invalidateOnError: ({ kind }) => [homeKeys.summaries(kind)]
	});
}

export function resetHomeLayoutMutation() {
	return createResourceMutation<{ kind: HomeKind }, HomeLayoutDto>({
		fn: ({ kind }) => api.resetHomeLayout(kind),
		invalidate: ({ kind }) => [homeKeys.summaries(kind)]
	});
}
