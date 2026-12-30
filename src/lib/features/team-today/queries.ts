import type { LoadTransport } from '#lib/api/bff-client.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { TeamFilter, TeamRow, TeamSummary } from './schemas';

const root = [...queryRoots.people, 'team-today'] as const;

export const TODAY: TeamFilter = { date: '', status: '', sort: 'name:asc' };

export const teamTodayRead = (filter: TeamFilter, via?: LoadTransport) => ({
	queryKey: [...root, filter] as const,
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listTeamToday({ ...filter, cursor }, signal, via)
});

export function teamTodayList(filter: () => TeamFilter): InfiniteList<TeamRow, TeamSummary> {
	return createInfiniteList<TeamRow, TeamSummary>({ read: () => teamTodayRead(filter()) });
}
