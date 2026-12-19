import { CalendarDate } from '@internationalized/date';
import { describe, expect, it } from 'vitest';
import {
	fyOf,
	matchPreset,
	PERIOD_PRESETS,
	presetRange,
	quarterOf,
	type PeriodPresetKey
} from '#lib/utils/period-presets.ts';

const day = (iso: string) => {
	const [y, m, d] = iso.split('-').map(Number);
	return new CalendarDate(y!, m!, d!);
};
const span = (key: PeriodPresetKey, today: string) => {
	const r = presetRange(key, day(today));
	return `${r.start.toString()}..${r.end.toString()}`;
};

describe('period presets', () => {
	it('this-quarter on 2026-12-17 is 2026-10-01..2026-12-31', () => {
		expect(span('this-quarter', '2026-12-17')).toBe('2026-10-01..2026-12-31');
		expect(quarterOf(day('2026-12-17')).label).toBe('Q3 FY 2026-27');
	});

	it('last-quarter on 2026-04-10 is 2026-01-01..2026-03-31 (Q4 of FY 2025-26)', () => {
		expect(span('last-quarter', '2026-04-10')).toBe('2026-01-01..2026-03-31');
		expect(quarterOf(day('2026-03-31')).label).toBe('Q4 FY 2025-26');
	});

	it('this-fy on 2027-03-31 is 2026-04-01..2027-03-31; on 2027-04-01 the next FY', () => {
		expect(span('this-fy', '2027-03-31')).toBe('2026-04-01..2027-03-31');
		expect(span('this-fy', '2027-04-01')).toBe('2027-04-01..2028-03-31');
		expect(span('last-fy', '2027-04-01')).toBe('2026-04-01..2027-03-31');
		expect(fyOf(day('2027-03-31')).label).toBe('FY 2026-27');
		expect(fyOf(day('2099-05-01')).label).toBe('FY 2099-00');
	});

	it('last-month on 2026-03-31 is February, 28 days', () => {
		expect(span('last-month', '2026-03-31')).toBe('2026-02-01..2026-02-28');
		expect(span('this-month', '2028-02-10')).toBe('2028-02-01..2028-02-29');
	});

	it('today and yesterday are one day, across a year end', () => {
		expect(span('today', '2027-01-01')).toBe('2027-01-01..2027-01-01');
		expect(span('yesterday', '2027-01-01')).toBe('2026-12-31..2026-12-31');
	});

	it('matchPreset names the preset of an exact range, else null', () => {
		const today = day('2026-12-17');
		for (const { key } of PERIOD_PRESETS)
			expect(matchPreset(presetRange(key, today), today)).toBe(key);
		expect(matchPreset({ start: day('2026-12-02'), end: day('2026-12-05') }, today)).toBeNull();
	});
});
