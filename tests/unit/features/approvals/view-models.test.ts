/**
 * The words of a discount or write-off request: a discount in percent, a write-off in rupees, the requester's own
 * limit beside it, and how it was decided.
 */
import { describe, expect, it } from 'vitest';
import {
	approvalAmount,
	approvalMeter,
	approvalRow,
	approvalState,
	decisionLine
} from '#lib/features/approvals/view-models.ts';
import { fakeApproval } from '../../../support/fake/vitest.ts';

describe('approvals', () => {
	it('reads a discount in percent and a write-off in rupees', () => {
		expect(approvalAmount({ kind: 'discount' }, 850)).toBe('8.5%');
		expect(approvalAmount({ kind: 'write_off' }, 45_000)).toContain('450');
	});

	it('a row names the document, the customer, who asked and what against which limit', () => {
		const a = fakeApproval({
			kind: 'discount',
			state: 'pending',
			ref: 'QT-0935',
			customer_name: 'Gupta Medical',
			requester_name: 'Amit',
			value: 800,
			limit: 500
		});
		expect(approvalRow(a)).toMatchObject({
			title: 'QT-0935 · Gupta Medical',
			sub: 'Amit: 8% off, limit 5%',
			stateLabel: 'Pending',
			stateVariant: 'warning'
		});
		expect(approvalState('superseded').label).toBe('Superseded');
	});

	it('the meter fills the limit as a share of what was asked', () => {
		expect(approvalMeter({ kind: 'discount', value: 800, limit: 500 })).toMatchObject({
			value: 500,
			max: 800
		});
	});

	it('says how a decided request was decided, and nothing for a pending one', () => {
		expect(decisionLine(fakeApproval({ state: 'pending' }))).toBeNull();
		expect(
			decisionLine(
				fakeApproval({
					kind: 'discount',
					state: 'rejected',
					decided_by_name: 'Neha',
					decision_reason: 'Too thin'
				})
			)
		).toBe('Rejected by Neha: Too thin');
		expect(
			decisionLine(fakeApproval({ kind: 'write_off', state: 'approved', decided_by_name: 'Neha' }))
		).toBe('Approved by Neha; the write-off posted.');
		expect(decisionLine(fakeApproval({ state: 'superseded' }))).toContain('Superseded');
	});
});
