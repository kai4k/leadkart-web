import { describe, expect, it } from 'vitest';
import { fakeEmailChangeRequest } from '../../../support/fake/vitest.ts';
import {
	emailChangeDecisionLine,
	emailChangeRow,
	emailChangeStateOf
} from '#lib/features/email-change-requests/view-models.ts';

describe('email-change view models', () => {
	it('words a cancelled request by its cause', () => {
		expect(emailChangeStateOf({ state: 'cancelled', cancel_cause: 'email_changed' }).label).toBe(
			'Cancelled · email changed'
		);
		expect(emailChangeStateOf({ state: 'pending', cancel_cause: undefined }).label).toBe('Pending');
	});

	it('a row shows the address asked for, why, and the requester only when given', () => {
		const req = fakeEmailChangeRequest({
			new_email: 'new@example.in',
			reason: 'Left the old firm',
			state: 'pending'
		});
		const own = emailChangeRow(req);
		expect(own).toMatchObject({ title: 'new@example.in', sub: 'Left the old firm' });
		expect(emailChangeRow(req, 'Asha Rao').meta).toContain('Asha Rao');
		expect(own.meta).not.toContain('Asha Rao');
	});

	it('says nothing about a pending request and who decided a decided one', () => {
		expect(emailChangeDecisionLine(fakeEmailChangeRequest({ state: 'pending' }))).toBeNull();
		expect(
			emailChangeDecisionLine(fakeEmailChangeRequest({ state: 'approved', decided_by_staff: true }))
		).toContain('LeadKart support');
		expect(
			emailChangeDecisionLine(
				fakeEmailChangeRequest({ state: 'approved', decided_by_staff: false })
			)
		).toContain('company admin');
	});
});
