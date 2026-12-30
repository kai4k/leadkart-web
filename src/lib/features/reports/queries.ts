import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport, QueryParams } from '#lib/api/bff-client.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { getReport } from './api';
import type { ReportPath } from './view-models';

/** One read per path and query, shared by the page and its first screen. */
export const reportRead = (path: ReportPath, query: QueryParams, via?: LoadTransport) => ({
	queryKey: [...queryRoots.reports, path, query] as const,
	queryFn: ({ signal }: { signal: AbortSignal }) => getReport(path, query, signal, via)
});

export const reportQuery = (get: () => { path: ReportPath; query: QueryParams }) =>
	createQuery(() => {
		const { path, query } = get();
		return reportRead(path, query);
	});
