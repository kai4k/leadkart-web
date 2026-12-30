/** Gateway for `/v1/people/team-today`. HTTP shape and parse only. */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { teamTodaySchema, type TeamFilter, type TeamRow, type TeamSummary } from './schemas';

export async function listTeamToday(
	{ date, status, sort, cursor }: TeamFilter & { cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<TeamRow, TeamSummary>> {
	const res = await api.get('/v1/people/team-today', teamTodaySchema, {
		query: {
			date: date || undefined,
			status: status || undefined,
			sort: sort || undefined,
			...cursorQuery({ cursor })
		},
		signal,
		via
	});
	return { ...toPage<'items', TeamRow, TeamSummary>(res, 'items'), meta: res.summary };
}
