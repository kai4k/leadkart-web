/** TanStack Query hooks for the activity targets, keyed by period. */
import { createQuery } from '@tanstack/svelte-query';
import { ConflictError } from '#lib/api/errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { quarterPeriod } from './view-models.ts';
import * as api from './api.ts';
import type { SetActivityRequest } from './schemas.ts';

const keys = {
	grid: (period: string) => [...queryRoots.activityTargets, period] as const
};

export function activityGridQuery(getPeriod: () => string | null) {
	return createQuery(() => {
		const period = getPeriod();
		return {
			queryKey: keys.grid(period ?? ''),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.getGrid(period ?? '', signal),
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
