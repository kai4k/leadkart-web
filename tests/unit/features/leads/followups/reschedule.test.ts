/** The quick picks of the reschedule dialog, on the business clock (India), whatever zone the browser is in. */
import { describe, expect, it } from 'vitest';
import { quickPicks } from '#lib/features/leads/followups/reschedule.ts';

const pick = (now: string, id: string) => quickPicks(new Date(now)).find((p) => p.id === id);

describe('quickPicks', () => {
	it('"In 1 hour" is an hour on, as the business clock reads it', () => {
		// 2026-12-18 10:20 in India
		expect(pick('2026-12-18T04:50:00Z', 'hour')).toMatchObject({
			date: '2026-12-18',
			time: '11:20'
		});
	});

	it('"In 1 hour" can cross midnight', () => {
		// 23:30 in India on the 18th
		expect(pick('2026-12-18T18:00:00Z', 'hour')).toMatchObject({
			date: '2026-12-19',
			time: '00:30'
		});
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
