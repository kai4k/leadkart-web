/** The quick picks of the reschedule dialog, on the business clock (India), whatever zone the browser is in. */
import { describe, expect, it } from 'vitest';
import { quickPicks, tomorrowOf } from '#lib/features/leads/followups/reschedule.ts';

const pick = (now: string, id: string) => quickPicks(new Date(now)).find((p) => p.id === id);

describe('quickPicks', () => {
	it('"In 1 hour" is an hour on, rounded up to the half hour the time field offers', () => {
		// 2026-12-18 10:20 in India
		expect(pick('2026-12-18T04:50:00Z', 'hour')).toMatchObject({
			date: '2026-12-18',
			time: '11:30'
		});
		// on the half hour it stays
		expect(pick('2026-12-18T04:30:00Z', 'hour')).toMatchObject({ time: '11:00' });
	});

	it('"In 1 hour" is not offered where the time field has no such slot (after 19:30, before 08:00)', () => {
		// 18:40 in India: an hour on is 19:40; 23:30: past midnight
		expect(pick('2026-12-18T13:10:00Z', 'hour')).toBeUndefined();
		expect(pick('2026-12-18T18:00:00Z', 'hour')).toBeUndefined();
	});

	it('"Tomorrow 10:00" is the next business day at ten', () => {
		// 00:30 on the 19th in India, still the 18th in UTC
		expect(pick('2026-12-18T19:00:00Z', 'tomorrow')).toMatchObject({
			date: '2026-12-20',
			time: '10:00'
		});
	});

	it('"Next Monday 10:00" is the Monday after today, even on a Monday', () => {
		// 2026-12-18 is a Friday; 2026-12-21 a Monday
		expect(pick('2026-12-18T04:50:00Z', 'monday')).toMatchObject({
			date: '2026-12-21',
			time: '10:00'
		});
		expect(pick('2026-12-21T04:50:00Z', 'monday')).toMatchObject({
			date: '2026-12-28',
			time: '10:00'
		});
	});

	it('names each pick as the dialog shows it', () => {
		expect(quickPicks(new Date('2026-12-18T04:50:00Z')).map((p) => p.label)).toEqual([
			'In 1 hour',
			'Tomorrow 10:00',
			'Next Monday 10:00'
		]);
	});
});

describe('tomorrowOf', () => {
	it("is tomorrow at ten on the business clock, whatever the laptop's day is", () => {
		// 23:30 on 17 Dec in UTC is already 05:00 on 18 Dec in India
		expect(tomorrowOf(new Date('2026-12-17T23:30:00Z'))).toMatchObject({
			date: '2026-12-19',
			time: '10:00'
		});
	});
});
