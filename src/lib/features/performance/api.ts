/** Gateway for the activity targets; components go through `queries.ts`. */
import { api, type LoadTransport } from '#lib/api/client.ts';
import { seg } from '#lib/utils/path-segment.ts';
import { activityGridSchema, type ActivityGrid, type SetActivityRequest } from './schemas.ts';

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
