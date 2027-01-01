import { describe, expect, it } from 'vitest';
import { fake, fakeLead, fakeReminder } from '../../../support/fake/vitest.ts';
import { TIME_SLOTS } from '#lib/utils/business-time.ts';
import { LeadCallDto } from '../../../../src/lib/api/generated/openapi-zod.ts';
import type { CrmLeadDto, ReminderDto } from '#lib/features/leads/schemas.ts';
import {
	callEntry,
	leadListParams,
	leadRow,
	leadRowSub,
	leadStateText,
	leadViews,
	locationLabel,
	offersOwnerFilter,
	reminderDueAt,
	reminderRow,
	stageLabel,
	stageStones,
	stageTargets,
	stageVariant,
	STATE_NOT_SET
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

	it('names the GST state by name and code, or says it is not set (a quotation needs it, GOR-I1)', () => {
		expect(leadStateText(lead({ state_code: '23' }))).toBe('Madhya Pradesh (23)');
		expect(leadStateText(lead({ state_code: undefined, state: undefined }))).toBe(STATE_NOT_SET);
		expect(STATE_NOT_SET).toBe('State not set');
	});
});

describe('a list row', () => {
	it('names the owner, or says the lead is unassigned', () => {
		const names = new Map([[U(7), 'Neha Verma']]);
		const nameOf = (id: string) => names.get(id) ?? 'Someone';
		expect(leadRow(lead({ assignee_membership_id: U(7) }), nameOf).owner).toBe('Neha Verma');
		expect(leadRow(lead(), nameOf).owner).toBe('Unassigned');
	});

	it('the one sub-line leads with the owner and the next follow-up, so a narrow pane cuts the phone, not them', () => {
		const row = leadRow(
			lead({
				assignee_membership_id: U(7),
				phone_e164: '+919876500001',
				next_follow_up_at: '2026-12-19T04:30:00Z',
				last_contacted_at: '2026-12-17T04:30:00Z'
			}),
			() => 'Neha Verma',
			new Date('2026-12-18T04:30:00Z')
		);
		const parts = leadRowSub(row).split(' · ');
		expect(parts[0]).toBe('Neha Verma');
		expect(parts[1]).toBe(row.nextFollowUp);
		expect(parts).toContain(row.lastContacted);
		expect(leadRowSub(row)).toContain(row.sub);
		// no follow-up: nothing empty in the line
		expect(leadRowSub({ ...row, nextFollowUp: undefined })).not.toContain(' ·  · ');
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

	it('gives everyone All, Mine and the follow-ups worklist', () => {
		expect(leadViews(none).map((v) => v.id)).toEqual(['all', 'mine', 'followups']);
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

	it('maps each view to Go filters: mine is my owner, the queue is assignee_status=left, the pool is owner=none', () => {
		expect(leadListParams('mine', {}, me)).toEqual({ owner: [me] });
		expect(leadListParams('handover', {}, me)).toEqual({ assignee_status: 'left' });
		expect(leadListParams('unassigned', {}, me)).toEqual({ owner: ['none'] });
		expect(leadListParams('all', {}, me)).toEqual({});
	});

	it('adds the filters and the page`s owners on top, a typed name as Go`s name, and drops empties', () => {
		expect(
			leadListParams('all', { stage: ['new'], city: [''] }, me, { owner: [U(4)], name: ' mahesh ' })
		).toEqual({
			stage: ['new'],
			name: 'mahesh',
			owner: [U(4)]
		});
		expect(leadListParams('handover', {}, me, { owner: [U(4)] })).toEqual({
			assignee_status: 'left',
			owner: [U(4)]
		});
	});

	it('"the book X left" is a handover id Go accepts, sent lower-case, never to the pool (ADR 0077)', () => {
		const id = '0191d8a0-7b3c-7e55-9c2a-5d1f3e4a6b70';
		expect(leadListParams('all', { handover: id.toUpperCase() }, me)).toEqual({ handover: id });
		expect(leadListParams('handover', { handover: id }, me)).toEqual({
			assignee_status: 'left',
			handover: id
		});
		// Go answers owner=none&handover= with 400 invalid_filter; a hand-edited link is read as absent
		expect(leadListParams('unassigned', { handover: id }, me)).toEqual({ owner: ['none'] });
		expect(leadListParams('all', { handover: 'not-an-id' }, me)).toEqual({});
	});

	it('the customers an import left without a field (`?missing=`, "Complete your data"); an unknown gap is dropped', () => {
		expect(leadListParams('all', { missing: 'phone' }, me)).toEqual({ missing: 'phone' });
		// lane OW: an imported customer nobody owns yet
		expect(leadListParams('all', { missing: 'owner' }, me)).toEqual({ missing: 'owner' });
		expect(leadListParams('all', { missing: 'gstin' }, me)).toEqual({});
	});

	it('an imported lead is a source of its own', () => {
		expect(leadListParams('all', { source: ['imported'] }, me)).toEqual({ source: ['imported'] });
	});

	it('neither the owner nor the name is a URL filter (a member id and a name stay out of the address bar)', () => {
		// @ts-expect-error assignee is not a URL filter
		expect(leadListParams('all', { assignee: U(4) }, me)).toEqual({});
		// @ts-expect-error q is not a URL filter
		expect(leadListParams('all', { q: 'mahesh' }, me)).toEqual({});
	});

	it('My leads and Unassigned name their own owner: a chosen owner is not sent (RW2-I6)', () => {
		expect(leadListParams('mine', {}, me, { owner: [U(4)] })).toEqual({ owner: [me] });
		// Go answers owner=none with a handover or assignee_status as 400 invalid_filter
		expect(leadListParams('unassigned', {}, me, { owner: [U(4)] })).toEqual({ owner: ['none'] });
	});

	it('offers the owner filter only to who may assign, and only in a view without its own owner', () => {
		expect(offersOwnerFilter('all', true)).toBe(true);
		expect(offersOwnerFilter('handover', true)).toBe(true);
		expect(offersOwnerFilter('mine', true)).toBe(false);
		expect(offersOwnerFilter('unassigned', true)).toBe(false);
		expect(offersOwnerFilter('all', false)).toBe(false);
	});

	it('ignores a stage or temperature that is no stage or temperature (a hand-edited link)', () => {
		expect(leadListParams('all', { stage: ['bogus'], temperature: ['tepid'] }, me)).toEqual({});
	});
});

describe('setting a reminder', () => {
	it('offers half-hour slots from 8:00 am to 7:30 pm, written the way people say them', () => {
		expect(TIME_SLOTS[0]).toEqual({ value: '08:00', label: '8:00 am' });
		expect(TIME_SLOTS.find((t) => t.value === '12:30')?.label).toBe('12:30 pm');
		expect(TIME_SLOTS.at(-1)).toEqual({ value: '19:30', label: '7:30 pm' });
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
});
