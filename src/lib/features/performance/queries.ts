/** TanStack Query hooks for the activity targets, keyed by period. */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { ConflictError } from '#lib/api/api-errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { quarterPeriod } from './view-models.ts';
import * as api from './api.ts';
import type { SetActivityRequest } from './schemas.ts';

const keys = {
	grid: (period: string) => [...queryRoots.activityTargets, period] as const
};

type Read = (query: api.Query, signal?: AbortSignal, via?: LoadTransport) => Promise<unknown>;

/** One read per query, shared by the page and its first screen. */
const analyticsRead =
	<F extends Read>(name: string, read: F) =>
	(query: api.Query, via?: LoadTransport) => ({
		queryKey: [...queryRoots.performance, name, query] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => read(query, signal, via) as ReturnType<F>
	});

export const scorecardsRead = analyticsRead('scorecards', api.getScorecards);
export const leaderboardRead = (query: api.Query, via?: LoadTransport) => ({
	queryKey: [...queryRoots.performance, 'leaderboard', query] as const,
	queryFn: ({ cursor, signal }: { cursor?: string; signal: AbortSignal }) =>
		api.getLeaderboardPage(query, cursor, signal, via)
});
export const growthRead = analyticsRead('growth', api.getGrowth);

export const scorecardsQuery = (get: () => api.Query) =>
	createQuery(() => ({ ...scorecardsRead(get()), staleTime: 30_000 }));
export const growthQuery = (get: () => api.Query) =>
	createQuery(() => ({ ...growthRead(get()), staleTime: 30_000 }));

export function memberScorecardQuery(getId: () => string | null, get: () => api.Query) {
	return createQuery(() => {
		const id = getId();
		const query = get();
		return {
			queryKey: [...queryRoots.performance, 'member', id, query] as const,
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				api.getMemberScorecard(id ?? '', query, signal),
			enabled: id !== null,
			staleTime: 30_000
		};
	});
}

/** One read per period, shared by the page and its first screen. */
export const activityGridRead = (period: string, via?: LoadTransport) => ({
	queryKey: keys.grid(period),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getGrid(period, signal, via)
});

export function activityGridQuery(getPeriod: () => string | null) {
	return createQuery(() => {
		const period = getPeriod();
		return {
			...activityGridRead(period ?? ''),
			enabled: period !== null,
			staleTime: 30_000
		};
	});
}

/** The answer is the month's grid; the quarter holding the month is re-read. A 409 re-reads the month. */
export function saveActivityMutation(savedToast: string) {
	return createResourceMutation({
		fn: (vars: { month: string; body: SetActivityRequest }) => api.saveMonth(vars.month, vars.body),
		writes: (vars, grid) => [[keys.grid(vars.month), grid] as const],
		invalidate: (vars) => [keys.grid(quarterPeriod(vars.month))],
		invalidateOnError: (vars, error) =>
			error instanceof ConflictError ? [keys.grid(vars.month)] : [],
		inlineErrors: true,
		successToast: savedToast
	});
}
