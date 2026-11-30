import { describe, expect, it } from 'vitest';
import { fake, fakeLead, fakeReminder } from '../../../support/fake/vitest.ts';
import { LeadCallDto } from '../../../../src/lib/api/generated/openapi-zod.ts';
import type { CrmLeadDto, ReminderDto } from '#lib/features/leads/schemas.ts';
import {
	callEntry,
	leadListParams,
	leadRow,
	leadViews,
	locationLabel,
	myReminderRows,
	offersOwnerFilter,
	phoneLabel,
	REMINDER_TIMES,
	reminderDueAt,
	reminderRow,
	stageLabel,
	stageStones,
	stageTargets,
	stageVariant
} from '#lib/features/leads/view-models.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function lead(over: Partial<CrmLeadDto> = {}): CrmLeadDto {
	return fakeLead({
		id: U(1),
		stage: 'contacted',
		contact_name: 'Mahesh Agarwal',
		city: 'Indore',
		state: 'Madhya Pradesh',
		pincode: '452001',
		...over
	}) as CrmLeadDto;
}

describe('stage label from the wire string (Home, the handover)', () => {
	it('names a known stage, and shows an unknown one as Go sent it', () => {
		expect(stageLabel('negotiation')).toBe('Negotiation');
		expect(stageLabel('someday')).toBe('someday');
		expect(stageLabel('toString')).toBe('toString');
	});
});

describe('stage stones', () => {
	it('marks the stages before the current one done and the later ones pending', () => {
		const stones = stageStones('interested');
		expect(stones.map((s) => [s.key, s.state])).toEqual([
			['new', 'complete'],
			['contacted', 'complete'],
			['interested', 'current'],
			['negotiation', 'pending'],
			['converted', 'pending']
		]);
	});

	it('shows a converted lead as every stone done', () => {
		expect(stageStones('converted').every((s) => s.state === 'complete')).toBe(true);
	});

	it('shows a lost lead as the stage it was never won from: nothing done, a Lost stone in error', () => {
		const stones = stageStones('lost');
		expect(stones.at(-1)).toMatchObject({ key: 'lost', state: 'error' });
		expect(stones.slice(0, -1).every((s) => s.state === 'pending')).toBe(true);
	});
});

describe('where a stage can go', () => {
	it('offers the other open stages and never the current one', () => {
		expect(stageTargets('contacted')).toEqual(['new', 'interested', 'negotiation']);
	});

	it('offers nothing for a converted or a lost lead (they are terminal)', () => {
		expect(stageTargets('converted')).toEqual([]);
		expect(stageTargets('lost')).toEqual([]);
	});

	it('colours stages by outcome: won is success, lost is danger', () => {
		expect(stageVariant('converted')).toBe('success');
		expect(stageVariant('lost')).toBe('danger');
	});
});

describe('display helpers', () => {
	it('puts city and state before the PIN, and falls back to the PIN alone', () => {
		expect(locationLabel(lead())).toBe('Indore, Madhya Pradesh · 452001');
		expect(locationLabel(lead({ city: undefined, state: undefined }))).toBe('452001');
		expect(locationLabel(lead({ city: undefined, state: undefined, pincode: undefined }))).toBe('');
	});

	it('writes an Indian mobile in groups, and leaves anything else as given', () => {
		expect(phoneLabel('+919876543210')).toBe('+91 98765 43210');
		expect(phoneLabel('+14155550123')).toBe('+14155550123');
	});
});

describe('a list row', () => {
	it('names the owner, or says the lead is unassigned', () => {
		const names = new Map([[U(7), 'Neha Verma']]);
		const nameOf = (id: string) => names.get(id) ?? 'Someone';
		expect(leadRow(lead({ assignee_membership_id: U(7) }), nameOf).owner).toBe('Neha Verma');
		expect(leadRow(lead(), nameOf).owner).toBe('Unassigned');
	});

	it('carries the stage label and its colour for the row pill', () => {
		expect(leadRow(lead({ stage: 'negotiation' }), () => '')).toMatchObject({
			title: 'Mahesh Agarwal',
			stageLabel: 'Negotiation'
		});
	});
});

describe('the views of the section nav', () => {
	const none = { readUnassigned: false, readTeamOrAll: false };

	it('gives everyone All and Mine', () => {
		expect(leadViews(none).map((v) => v.id)).toEqual(['all', 'mine']);
	});

	it('adds the pool for a holder of read_unassigned, and the handover queue for a team or company reader', () => {
		expect(leadViews({ ...none, readUnassigned: true }).map((v) => v.id)).toContain('unassigned');
		expect(leadViews({ ...none, readTeamOrAll: true }).map((v) => v.id)).toContain('handover');
		expect(leadViews(none).map((v) => v.id)).not.toContain('handover');
		expect(leadViews(none).map((v) => v.id)).not.toContain('unassigned');
	});
});

describe('the list query', () => {
	const me = U(9);

	it('maps each view to Go filters: mine is my assignee, the queue is assignee_status=inactive', () => {
		expect(leadListParams('mine', {}, me)).toEqual({ assignee: me });
		expect(leadListParams('handover', {}, me)).toEqual({ assignee_status: 'inactive' });
		expect(leadListParams('unassigned', {}, me)).toEqual({ unassigned: true });
		expect(leadListParams('all', {}, me)).toEqual({});
	});

	it('adds the filters and the page`s owner on top, a typed name as Go`s name, and drops empties', () => {
		expect(
			leadListParams('all', { stage: 'new', city: '' }, me, { owner: U(4), name: ' mahesh ' })
		).toEqual({
			stage: 'new',
			name: 'mahesh',
			assignee: U(4)
		});
		expect(leadListParams('handover', {}, me, { owner: U(4) })).toEqual({
			assignee_status: 'inactive',
			assignee: U(4)
		});
	});

	it('"the book X left" is a handover id Go accepts, sent lower-case, never to the pool (ADR 0077)', () => {
		const id = '0191d8a0-7b3c-7e55-9c2a-5d1f3e4a6b70';
		expect(leadListParams('all', { handover: id.toUpperCase() }, me)).toEqual({ handover: id });
		expect(leadListParams('handover', { handover: id }, me)).toEqual({
			assignee_status: 'inactive',
			handover: id
		});
		// Go answers unassigned=true&handover= with 400 invalid_filter; a hand-edited link is read as absent
		expect(leadListParams('unassigned', { handover: id }, me)).toEqual({ unassigned: true });
		expect(leadListParams('all', { handover: 'not-an-id' }, me)).toEqual({});
	});

	it('neither the owner nor the name is a URL filter (a member id and a name stay out of the address bar)', () => {
		expect(leadListParams('all', { assignee: U(4) } as never, me)).toEqual({});
		expect(leadListParams('all', { q: 'mahesh' } as never, me)).toEqual({});
	});

	it('My leads and Unassigned name their own owner: a chosen owner is not sent (RW2-I6)', () => {
		expect(leadListParams('mine', {}, me, { owner: U(4) })).toEqual({ assignee: me });
		// Go answers unassigned=true&assignee= with 400 invalid_filter
		expect(leadListParams('unassigned', {}, me, { owner: U(4) })).toEqual({ unassigned: true });
	});

	it('offers the owner filter only to who may assign, and only in a view without its own owner', () => {
		expect(offersOwnerFilter('all', true)).toBe(true);
		expect(offersOwnerFilter('handover', true)).toBe(true);
		expect(offersOwnerFilter('mine', true)).toBe(false);
		expect(offersOwnerFilter('unassigned', true)).toBe(false);
		expect(offersOwnerFilter('all', false)).toBe(false);
	});

	it('ignores a stage or temperature that is no stage or temperature (a hand-edited link)', () => {
		expect(leadListParams('all', { stage: 'bogus', temperature: 'tepid' }, me)).toEqual({});
	});
});

describe('setting a reminder', () => {
	it('offers half-hour slots from 8:00 am to 7:30 pm, written the way people say them', () => {
		expect(REMINDER_TIMES[0]).toEqual({ value: '08:00', label: '8:00 am' });
		expect(REMINDER_TIMES.find((t) => t.value === '12:30')?.label).toBe('12:30 pm');
		expect(REMINDER_TIMES.at(-1)).toEqual({ value: '19:30', label: '7:30 pm' });
	});

	it('turns the picked date and time into the instant Go stores', () => {
		// India's 09:30 (the business clock; any browser zone: tests/unit/utils/business-time.test.ts)
		expect(reminderDueAt('2026-11-28', '09:30')).toBe('2026-11-28T04:00:00.000Z');
	});
});

describe('calls and reminders', () => {
	it('shows a call with its outcome, notes and who logged it', () => {
		const entry = callEntry(
			fake(LeadCallDto, {
				id: U(5),
				lead_id: U(1),
				outcome: 'callback_requested',
				notes: 'Call after 6 pm',
				logged_by_membership_id: U(7)
			}),
			() => 'Neha Verma'
		);
		expect(entry.title).toBe('Callback requested');
		expect(entry.lines).toContain('By Neha Verma');
		expect(entry.accent).toBe('info');
	});

	const reminder = (over: Partial<ReminderDto> = {}): ReminderDto =>
		fakeReminder({
			id: U(20),
			lead_id: U(1),
			type: 'callback',
			state: 'pending',
			due_at: '2026-11-27T09:00:00Z',
			...over
		}) as ReminderDto;
	const now = new Date('2026-11-26T12:00:00Z');

	it('flags a pending reminder as overdue only when it is past due', () => {
		expect(reminderRow(reminder(), (id) => id, now).overdue).toBe(false);
		expect(reminderRow(reminder({ due_at: '2026-11-25T09:00:00Z' }), (id) => id, now).overdue).toBe(
			true
		);
	});

	it('says how a closed reminder ended: sent, or cancelled with its reason', () => {
		const sent = reminderRow(
			reminder({ state: 'sent', sent_at: '2026-11-27T09:05:00Z' }),
			(id) => id,
			now
		);
		expect(sent).toMatchObject({ closed: true, overdue: false, outcome: 'Sent' });
		const cancelled = reminderRow(
			reminder({
				state: 'cancelled',
				cancelled_at: '2026-11-26T10:00:00Z',
				cancel_reason: 'Spoke today'
			}),
			(id) => id,
			now
		);
		expect(cancelled.outcome).toBe('Cancelled · Spoke today');
	});

	it('lists my reminders in the order Go sends (due_at ascending) and notes the ones I hold for a leaver', () => {
		const rows = myReminderRows(
			[
				reminder({
					id: U(22),
					due_at: '2026-11-26T09:00:00Z',
					assigned_to_membership_id: U(8),
					responsible_membership_id: U(7)
				}),
				reminder({ id: U(21), due_at: '2026-11-28T09:00:00Z' })
			],
			U(7),
			now
		);
		expect(rows.map((r) => r.id)).toEqual([U(22), U(21)]);
		expect(rows[0]).toMatchObject({ standingIn: true, overdue: true });
	});

	it('never re-sorts by the text of the instant (RW2-M8): offsets differ, the instants do not', () => {
		// 10:00 IST is 04:30Z, before 05:00Z; as text it sorts after
		const rows = myReminderRows(
			[
				reminder({ id: U(31), due_at: '2026-11-28T10:00:00+05:30' }),
				reminder({ id: U(32), due_at: '2026-11-28T05:00:00Z' })
			],
			U(7),
			now
		);
		expect(rows.map((r) => r.id)).toEqual([U(31), U(32)]);
	});
});
