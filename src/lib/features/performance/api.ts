/** Gateway for the activity targets; components go through `queries.ts`. */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	activityGridSchema,
	growthSchema,
	leaderboardSchema,
	memberScorecardSchema,
	scorecardsSchema,
	type ActivityGrid,
	type Growth,
	type Leaderboard,
	type MemberScorecard,
	type Scorecards,
	type SetActivityRequest
} from './schemas.ts';

/** Query parameters Go takes; an absent one is not sent. */
export type Query = Record<string, string>;
type Get<T> = (query: Query, signal?: AbortSignal, via?: LoadTransport) => Promise<T>;

export const getScorecards: Get<Scorecards> = (query, signal, via) =>
	api.get('/v1/analytics/scorecards', scorecardsSchema, { query, signal, via });

export const getMemberScorecard = (
	membershipId: string,
	query: Query,
	signal?: AbortSignal
): Promise<MemberScorecard> =>
	api.get(`/v1/analytics/scorecards/${seg(membershipId)}`, memberScorecardSchema, {
		query,
		signal
	});

export type LeaderboardEntry = Leaderboard['entries'][number];
/** What every page repeats beside the ranked rows. */
export type LeaderboardMeta = Pick<Leaderboard, 'basis' | 'me' | 'total' | 'can_view_entries'>;

export async function getLeaderboardPage(
	query: Query,
	cursor: string | undefined,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<LeaderboardEntry, LeaderboardMeta>> {
	const res = await api.get('/v1/analytics/leaderboards', leaderboardSchema, {
		query: { ...query, ...cursorQuery({ cursor }) },
		signal,
		via
	});
	const { basis, me, total, can_view_entries } = res;
	return { ...toPage(res, 'entries'), meta: { basis, me, total, can_view_entries } };
}

export const getGrowth: Get<Growth> = (query, signal, via) =>
	api.get('/v1/analytics/growth', growthSchema, { query, signal, via });

/** `GET /v1/analytics/activity-targets`: a month (`YYYY-MM`) or a financial-year quarter (`YYYY-Qn`). */
export function getGrid(
	period: string,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<ActivityGrid> {
	return api.get('/v1/analytics/activity-targets', activityGridSchema, {
		query: { period },
		signal,
		via
	});
}

/** `PUT /v1/analytics/activity-targets/{month}`: all or nothing; 204 (`null`) when the caller may not read. */
export function saveMonth(month: string, body: SetActivityRequest): Promise<ActivityGrid | null> {
	return api.putResource(`/v1/analytics/activity-targets/${seg(month)}`, body, activityGridSchema);
}
