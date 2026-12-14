import { describe, expect, it } from 'vitest';
import { fakeInboxRow } from '../../../support/fake/vitest.ts';
import { editedLine } from '#lib/features/imports/inbox/view-models.ts';

const NOW = new Date('2026-12-13T12:00:00Z');
const nameOf = (id: string) => (id === 'm1' ? 'Asha Rao' : 'Unknown member');

describe('editedLine', () => {
	it('is absent for a row never edited', () => {
		expect(editedLine({ edited_by_support: false }, nameOf, NOW)).toBeUndefined();
	});

	it('names the member and when', () => {
		const line = editedLine(
			{
				edited_at: '2026-12-13T10:00:00Z',
				edited_by_membership_id: 'm1',
				edited_by_support: false
			},
			nameOf,
			NOW
		);
		expect(line).toEqual({
			text: 'Edited by Asha Rao',
			datetime: '2026-12-13T10:00:00Z',
			when: '2 hours ago'
		});
	});

	it('says LeadKart support for staff and never shows the operator person id', () => {
		const line = editedLine(
			fakeInboxRow({
				edited_at: '2026-12-13T10:00:00Z',
				edited_by_support: true,
				edited_by_operator_person_id: '33333333-3333-4333-8333-333333333333'
			}),
			nameOf,
			NOW
		);
		expect(line?.text).toBe('Edited by LeadKart support');
		expect(JSON.stringify(line)).not.toContain('33333333');
	});
});
