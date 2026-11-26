/**
 * A picked day range as the half-open instants Go's audit filters take: `from` inclusive, `to` EXCLUSIVE, so the last
 * picked day is wholly inside. Days are the viewer's own (the same zone the timestamps are shown in).
 */
import { describe, expect, it } from 'vitest';
import { dayRangeInstants } from '#lib/utils/day-range.ts';

const local = (y: number, m: number, d: number) => new Date(y, m - 1, d).toISOString();

describe('dayRangeInstants', () => {
	it('from is the start of the first day, to is the start of the day AFTER the last', () => {
		expect(dayRangeInstants({ start: '2026-11-10', end: '2026-11-12' })).toEqual({
			from: local(2026, 11, 10),
			to: local(2026, 11, 13)
		});
	});
	it('a single day is [that day, the next)', () => {
		expect(dayRangeInstants({ start: '2026-02-28', end: '2026-02-28' })).toEqual({
			from: local(2026, 2, 28),
			to: local(2026, 3, 1)
		});
	});
	it('a side left blank is not sent', () => {
		expect(dayRangeInstants({ start: '2026-11-10', end: '' })).toEqual({
			from: local(2026, 11, 10),
			to: undefined
		});
		expect(dayRangeInstants({ start: '', end: '2026-12-31' })).toEqual({
			from: undefined,
			to: local(2027, 1, 1)
		});
		expect(dayRangeInstants({ start: '', end: '' })).toEqual({ from: undefined, to: undefined });
	});
	it('a value that is not a real date is not sent (Go would answer 400 invalid_filter)', () => {
		expect(dayRangeInstants({ start: '2026-02-30', end: 'nope' })).toEqual({
			from: undefined,
			to: undefined
		});
	});
});
