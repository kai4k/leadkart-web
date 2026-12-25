import { describe, expect, it } from 'vitest';
import { fake } from '../../../support/fake/vitest';
import { MonthDayDto } from '../../../../src/lib/api/generated/contract/people';
import {
	correctionBody,
	correctionWindow,
	daySummaryLine,
	hours,
	monthDayCell,
	recentMonths
} from '#lib/features/attendance/view-models.ts';

const now = new Date('2026-03-01T20:00:00Z'); // already 2 March in India

describe('attendance view models', () => {
	it('opens corrections for the last 31 India days', () => {
		const { min, max } = correctionWindow(now);
		expect([min.toString(), max.toString()]).toEqual(['2026-01-30', '2026-03-02']);
	});

	it('sends India wall times as instants and leaves a blank one out', () => {
		const body = correctionBody({
			business_date: '2026-03-02',
			start: '09:30',
			end: '',
			reason: ' forgot '
		});
		expect(new Date(body.started_at ?? '').toISOString()).toBe('2026-03-02T04:00:00.000Z');
		expect(body.ended_at).toBeUndefined();
		expect(body.reason).toBe('forgot');
	});

	it('codes each day of the month grid', () => {
		const cell = (status: string, leave_type_code?: string) =>
			monthDayCell(fake(MonthDayDto, { status, leave_type_code }));
		expect(cell('on_leave', 'CL').code).toBe('OL');
		expect(cell('on_leave', 'CL').label).toContain('(CL)');
		expect(cell('').code).toBe('·');
		expect(cell('').label).toContain('to come');
	});

	it('totals and lists months', () => {
		expect(hours(485)).toBe('8h 05m');
		expect(daySummaryLine({ present: 2, absent: 0 })).toBe('Present 2');
		expect(recentMonths(now).map((m) => m.value)).toContain('2025-04');
		expect(recentMonths(now)[0]?.value).toBe('2026-03');
	});
});
