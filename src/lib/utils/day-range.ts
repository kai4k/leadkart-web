/**
 * A picked day range (`YYYY-MM-DD` start and end, both days inclusive) as the instants Go's audit filters take:
 * `from` is inclusive and `to` EXCLUSIVE (RFC 3339), so `to` is the start of the day after the last picked day and that
 * day is wholly inside. Days are the viewer's own, the zone every timestamp is shown in. A blank or impossible date is
 * left out (Go answers a value that does not parse with 400 `invalid_filter`).
 */
import { fromDateOnly } from './date-only';

export interface DayRange {
	start: string;
	end: string;
}

export function dayRangeInstants(range: DayRange): { from?: string; to?: string } {
	const start = fromDateOnly(range.start);
	const end = fromDateOnly(range.end);
	return {
		from: start ? new Date(start.year, start.month - 1, start.day).toISOString() : undefined,
		to: end ? new Date(end.year, end.month - 1, end.day + 1).toISOString() : undefined
	};
}
