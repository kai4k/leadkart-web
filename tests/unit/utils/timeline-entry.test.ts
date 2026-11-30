/** One mapper turns Go's three assignment trails (lead, lead reminder, task) into timeline entries. */
import { describe, expect, it } from 'vitest';
import { assignmentEntry } from '#lib/utils/timeline-entry.ts';
import { fake } from '../../support/fake/vitest.ts';
import { LeadAssignmentDto } from '../../../src/lib/api/generated/openapi-zod.ts';

const names: Record<string, string> = { a: 'Asha', b: 'Bala', c: 'Chitra (left)' };
const nameOf = (id: string) => names[id] ?? 'Unknown member';
// the short ids ('a', 'b', 'c') are what the names table keys: not held to Go's UUIDs
const row = fake(
	LeadAssignmentDto,
	{
		id: 'r1',
		previous_assignee_membership_id: 'a',
		assignee_membership_id: 'b',
		assigned_by_membership_id: 'c',
		reason: 'Asha left',
		assigned_at: '2026-11-20T10:00:00Z'
	},
	{ lenient: true }
);

describe('assignmentEntry', () => {
	it('names the move, the reason and who did it', () => {
		const e = assignmentEntry(row, nameOf);
		expect(e.id).toBe('r1');
		expect(e.title).toBe('Reassigned · Asha → Bala');
		expect(e.datetime).toBe('2026-11-20T10:00:00Z');
		expect(e.lines).toEqual(['Asha left', 'By Chitra (left)']);
	});

	it('a first assignment has no "from", and a bulk move says so', () => {
		const e = assignmentEntry(
			{ ...row, previous_assignee_membership_id: undefined, reason: undefined, batch_id: 'x' },
			nameOf
		);
		expect(e.title).toBe('Assigned · Bala');
		expect(e.lines).toEqual(['By Chitra (left) · part of a bulk move']);
	});

	it('a move made by platform staff reads as support and never names the operator (ADR 0077)', () => {
		const e = assignmentEntry(
			{ ...row, assigned_by_membership_id: undefined, by_support: true, batch_id: 'x' },
			nameOf
		);
		expect(e.lines).toEqual(['Asha left', 'By LeadKart support · part of a bulk move']);
	});

	it('an id nobody resolves never shows raw', () => {
		const e = assignmentEntry({ ...row, assignee_membership_id: 'zzz-raw-id' }, nameOf);
		expect(e.title).not.toContain('zzz-raw-id');
	});
});
