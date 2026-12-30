/**
 * Gateway for the sales targets. Components never call it: they go through `queries.ts`. The save answers the
 * board of the month exactly as the read does (200), or 204 (`null`) when the caller may write but not read it
 * (ADR 0074).
 */
import { api } from '#lib/api/bff-client.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	targetHistorySchema,
	targetsBoardSchema,
	type Period,
	type SetTargetMonthsRequest,
	type SetTargetsRequest,
	type TargetHistory,
	type TargetsBoard
} from './schemas.ts';

/** `GET /v1/sales-targets`: the caller's scope as a tree, over the months `from` to `to` (inclusive). */
export function getBoard(
	from: Period,
	to: Period,
	opts: { onlyMe?: boolean; signal?: AbortSignal } = {}
): Promise<TargetsBoard> {
	return api.get('/v1/sales-targets', targetsBoardSchema, {
		query: { from, to, member: opts.onlyMe ? 'me' : undefined },
		signal: opts.signal
	});
}

/** `PUT /v1/sales-targets/{periodId}`: the plans of one month, all or nothing. */
export function saveMonth(period: Period, body: SetTargetsRequest): Promise<TargetsBoard | null> {
	return api.putResource(`/v1/sales-targets/${seg(period)}`, body, targetsBoardSchema);
}

/**
 * `PUT /v1/sales-targets`: plans of up to three months in ONE transaction (a quarter spread over its months), every
 * month or none; the answer is the board of the months saved, first to last.
 */
export function saveMonths(body: SetTargetMonthsRequest): Promise<TargetsBoard | null> {
	return api.putResource('/v1/sales-targets', body, targetsBoardSchema);
}

/** `GET /v1/sales-targets/{membershipId}/{periodId}/history`: every version of one member-month, newest first. */
export function getHistory(
	membershipId: string,
	period: Period,
	signal?: AbortSignal
): Promise<TargetHistory> {
	return api.get(
		`/v1/sales-targets/${seg(membershipId)}/${seg(period)}/history`,
		targetHistorySchema,
		{ signal }
	);
}
