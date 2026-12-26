/** Activity-target schemas: the generated contract, unchanged. Money (`collections_paise`) is integer paise. */
import type { z } from 'zod';
import {
	ActivityTargetsResponse,
	Growth as GrowthContract,
	Leaderboard as LeaderboardContract,
	MemberScorecard as MemberScorecardContract,
	Scorecards as ScorecardsContract,
	type SetActivityTargetsRequest
} from '#lib/api/generated/contract/analytics.ts';

export const activityGridSchema = ActivityTargetsResponse;
export type ActivityGrid = z.output<typeof activityGridSchema>;
export type ActivityMember = ActivityGrid['members'][number];

export type SetActivityRequest = z.input<typeof SetActivityTargetsRequest>;
export type ActivityPlan = SetActivityRequest['plans'][number];

export const scorecardsSchema = ScorecardsContract;
export const memberScorecardSchema = MemberScorecardContract;
export const leaderboardSchema = LeaderboardContract;
export const growthSchema = GrowthContract;
export type Scorecards = z.output<typeof scorecardsSchema>;
export type ScorecardNode = Scorecards['nodes'][number];
export type MemberScorecard = z.output<typeof memberScorecardSchema>;
export type Leaderboard = z.output<typeof leaderboardSchema>;
export type Growth = z.output<typeof growthSchema>;
