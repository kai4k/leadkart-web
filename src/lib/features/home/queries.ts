/**
 * Home query hook. `homeSummaryQuery` refetches every 60 s while the tab is in front, so the campus and the
 * numbers stay live without a manual refresh (the reference shows a "Live" stamp).
 */
import { createQuery } from '@tanstack/svelte-query';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api.ts';
import type { HomeKind } from './schemas.ts';

const homeKeys = {
	summary: (kind: HomeKind) => [...queryRoots.home, 'summary', kind] as const
};

export function homeSummaryQuery(getKind: () => HomeKind | null) {
	return createQuery(() => {
		const kind = getKind();
		return {
			queryKey: homeKeys.summary(kind ?? 'owner'),
			enabled: kind !== null,
			queryFn: ({ signal }) => api.getHomeSummary(kind ?? 'owner', signal),
			refetchInterval: 60_000,
			staleTime: 30_000
		};
	});
}
