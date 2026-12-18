/**
 * The follow-ups worklist (W3 lists 4, Task 4): the row's shape, the list's params and the config.
 * Every expectation names what it overrides.
 */
import { describe, expect, it } from 'vitest';
import { FOLLOW_UP_SORT, FOLLOW_UPS_LIST } from '#lib/features/leads/followups/list-config.ts';
import {
	followUpListParams,
	followUpRow,
	presetOwners
} from '#lib/features/leads/followups/view-models.ts';
import { fakeReminder } from '../../../../support/fake/vitest.ts';

const NOW = new Date('2026-12-18T10:00:00+05:30');
const MEMBER = '00000000-0000-4000-8000-0000000000b1';
const nameOf = (id: string) => (id === MEMBER ? 'Neha Verma' : 'Someone');

describe('followUpRow', () => {
	it('overdue is red only when past due', () => {
		const past = followUpRow(
			fakeReminder({ state: 'pending', due_at: '2026-12-18T09:00:00+05:30' }),
			nameOf,
			NOW
		);
		const later = followUpRow(
			fakeReminder({ state: 'pending', due_at: '2026-12-18T17:00:00+05:30' }),
			nameOf,
			NOW
		);
		expect(past.overdue).toBe(true);
		expect(later.overdue).toBe(false);
	});

	it("names the lead, its place and the reminder's type", () => {
		const row = followUpRow(
			fakeReminder({
				lead_name: 'Sharma Medicos',
				lead_city: 'Indore',
				lead_phone_e164: '+919812345678',
				type: 'mature_lead',
				assigned_to_membership_id: MEMBER
			}),
			nameOf,
			NOW
		);
		expect(row).toMatchObject({
			leadName: 'Sharma Medicos',
			city: 'Indore',
			phone: '+919812345678',
			typeLabel: 'Mature lead',
			ownerName: 'Neha Verma'
		});
	});

	it('a reminder whose lead name is hidden still has a row title', () => {
		expect(followUpRow(fakeReminder({ lead_name: undefined }), nameOf, NOW).leadName).toBe('Lead');
	});
});

describe('followUpListParams', () => {
	it('a person without the team read asks for the reminders that remind them', () => {
		expect(followUpListParams({}, {}, 'due:asc', { mine: true }).responsible).toBe('me');
	});

	it('a person who picks owners asks for those, not for their own', () => {
		const params = followUpListParams({}, { owner: [MEMBER] }, 'due:asc', { mine: true });
		expect(params.owner).toEqual([MEMBER]);
		expect(params.responsible).toBeUndefined();
	});

	it("sends the bucket, the dates and the types as Go's params", () => {
		const params = followUpListParams(
			{
				due: 'overdue',
				due_range_from: '2026-12-01',
				due_range_to: '2026-12-10',
				type: ['callback', 'manual']
			},
			{},
			'due:desc',
			{ mine: false }
		);
		expect(params).toMatchObject({
			due: 'overdue',
			due_from: '2026-12-01',
			due_to: '2026-12-10',
			type: ['callback', 'manual'],
			sort: 'due:desc'
		});
		expect(params.responsible).toBeUndefined();
	});

	it('sends what was typed by phone, a name by name', () => {
		expect(
			followUpListParams({}, { phone: '98765 43210' }, 'due:asc', { mine: false })
		).toMatchObject({ phone: '98765 43210' });
		expect(followUpListParams({}, { name: 'Sharma' }, 'due:asc', { mine: false })).toMatchObject({
			name: 'Sharma'
		});
	});

	it('drops a bucket Go does not know', () => {
		expect(
			followUpListParams({ due: 'bogus' }, {}, 'due:asc', { mine: false }).due
		).toBeUndefined();
	});
});

describe('FOLLOW_UPS_LIST', () => {
	it("is Go's follow-ups list, soonest first by default", () => {
		expect(FOLLOW_UPS_LIST.key).toBe('crm.follow_ups');
		expect(FOLLOW_UPS_LIST.sort).toBe(FOLLOW_UP_SORT);
		expect(FOLLOW_UP_SORT.options.map((o) => o.value)).toEqual(['due:asc', 'due:desc']);
	});

	it('keeps owners and team out of the URL', () => {
		expect(Object.keys(FOLLOW_UPS_LIST.url)).not.toContain('owner');
		expect(Object.keys(FOLLOW_UPS_LIST.page ?? {})).toEqual(['owner', 'team']);
	});

	it('offers every reminder type the contract has', () => {
		const type = FOLLOW_UPS_LIST.fields.find((f) => f.key === 'type');
		expect(type?.options?.map((o) => o.value)).toEqual(['callback', 'mature_lead', 'manual']);
	});
});

describe('presetOwners', () => {
	it('Home\'s View all hands over "my own": the owner filter starts as the caller, from the page state', () => {
		expect(presetOwners({ followUpsOwner: 'me' }, MEMBER)).toEqual([MEMBER]);
	});

	it('is nothing without the hand-over, or without a caller', () => {
		expect(presetOwners({}, MEMBER)).toBeUndefined();
		expect(presetOwners({ followUpsOwner: 'me' }, undefined)).toBeUndefined();
	});
});
