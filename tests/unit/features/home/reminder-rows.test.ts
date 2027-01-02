/** The rep Home's reminder rows: Go's order kept, overdue flagged, a leaver's reminder marked as held for me. */
import { describe, expect, it } from 'vitest';
import { myReminderRows } from '#lib/features/home/view-models.ts';
import { fakeReminder } from '../../../support/fake/index.ts';

const NOW = new Date('2026-12-03T10:00:00+05:30');
const ME = '00000000-0000-4000-8000-000000000901';
const OTHER = '00000000-0000-4000-8000-000000000902';

// only what the rows read is set; the rest of the record is the generator's
const reminder = (over: Parameters<typeof fakeReminder>[0], seed: string) =>
	fakeReminder(
		{
			assigned_to_membership_id: ME,
			responsible_membership_id: undefined,
			due_at: '2026-12-03T15:00:00+05:30',
			...over
		},
		{ seed: `home-reminder-rows:${seed}` }
	);

describe('myReminderRows', () => {
	it('keeps Go’s order, words the kind and flags only the past-due ones', () => {
		const first = reminder({ due_at: '2026-12-03T09:00:00+05:30', type: 'manual' }, 'a');
		const second = reminder({ type: 'mature_lead', notes: 'Call back' }, 'b');
		const rows = myReminderRows([first, second], ME, NOW);
		expect(rows.map((r) => r.id)).toEqual([first.id, second.id]);
		expect(rows.map((r) => r.kind)).toEqual(['Manual', 'Reorder follow-up']);
		expect(rows.map((r) => r.overdue)).toEqual([true, false]);
		expect(rows[1]!.notes).toBe('Call back');
	});

	it('never re-sorts by the text of the instant (RW2-M8): offsets differ, the instants do not', () => {
		// 10:00 IST is 04:30Z, before 05:00Z; as text it sorts after
		const first = reminder({ due_at: '2026-12-04T10:00:00+05:30' }, 'e');
		const second = reminder({ due_at: '2026-12-04T05:00:00Z' }, 'f');
		expect(myReminderRows([first, second], ME, NOW).map((r) => r.id)).toEqual([
			first.id,
			second.id
		]);
	});

	it('marks a leaver’s reminder that waits on me as their manager', () => {
		const [own, held] = myReminderRows(
			[
				reminder({}, 'c'),
				reminder({ assigned_to_membership_id: OTHER, responsible_membership_id: ME }, 'd')
			],
			ME,
			NOW
		);
		expect(own!.standingIn).toBe(false);
		expect(held!.standingIn).toBe(true);
	});
});
