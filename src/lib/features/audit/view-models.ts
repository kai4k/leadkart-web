/** Pure transforms for the activity feeds: what the filters ask of Go. No async, no DOM, no side effects. */
import { dayRangeInstants, type DayRange } from '#lib/utils/day-range.ts';
import type { ActivityParams } from './types';

/** The feed's filter as Go reads it: who did it, and the chosen days as instants. */
export function activityParams(actor: string, range: DayRange): ActivityParams {
	return { actor: actor || undefined, ...dayRangeInstants(range) };
}
