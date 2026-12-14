/**
 * The one query of "Complete your data", shared by the Home card and the page (one key, so opening the page from the
 * card reads nothing twice). A write that fills a field re-reads it under `queryRoots.completeness`.
 */
import { createQuery } from '@tanstack/svelte-query';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api.ts';

const completenessKey = () => [...queryRoots.completeness, 'summary'] as const;

export function dataCompletenessQuery() {
	return createQuery(() => ({
		queryKey: completenessKey(),
		queryFn: ({ signal }) => api.getDataCompleteness(signal),
		staleTime: 30_000
	}));
}
