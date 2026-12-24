/**
 * The words a request falls back to when Go leaves a name out (a requester or approver who has since left, a
 * quotation with no customer), the discount against write-off units, the meter's floor, and the sections each kind of
 * caller sees.
 */
import { describe, expect, it } from 'vitest';
import {
	approvalAmount,
	approvalMeter,
	approvalRow,
	approvalSections,
	decisionLine
} from '#lib/features/approvals/view-models.ts';
import { fakeApproval } from '../../../support/fake/vitest.ts';

describe('approvalRow fallbacks', () => {
	it('an unnamed requester is "Someone"', () => {
		const row = approvalRow(
			fakeApproval({ kind: 'discount', requester_name: '', value: 800, limit: 500 })
		);
		expect(row.sub).toBe('Someone: 8% off, limit 5%');
	});

	it('the title is whatever of the document and customer exists', () => {
		expect(approvalRow(fakeApproval({ ref: 'QT-1', customer_name: '' })).title).toBe('QT-1');
		expect(approvalRow(fakeApproval({ ref: '', customer_name: 'Gupta Medical' })).title).toBe(
			'Gupta Medical'
		);
	});

	it('a write-off says what is written off against what limit, in rupees', () => {
		const row = approvalRow(
			fakeApproval({ kind: 'write_off', requester_name: 'Amit', value: 150_000, limit: 100_000 })
		);
		expect(row.sub).toContain('Amit: write off');
		expect(row.sub).toContain(approvalAmount({ kind: 'write_off' }, 150_000));
		expect(row.sub).not.toContain('%');
	});
});

describe('decisionLine without a name or a note', () => {
	it('an approved discount without an approver or a revision still reads', () => {
		const line = decisionLine(
			fakeApproval({
				kind: 'discount',
				state: 'approved',
				decided_by_name: '',
				revision_number: undefined
			})
		);
		expect(line).toBe('Approved by an approver for revision .');
	});

	it('an approved discount names the approver and the revision', () => {
		const line = decisionLine(
			fakeApproval({
				kind: 'discount',
				state: 'approved',
				decided_by_name: 'Neha',
				revision_number: 2
			})
		);
		expect(line).toBe('Approved by Neha for revision 2.');
	});

	it('a write-off approved by nobody named says an approver, and that it posted', () => {
		expect(
			decisionLine(fakeApproval({ kind: 'write_off', state: 'approved', decided_by_name: '' }))
		).toBe('Approved by an approver; the write-off posted.');
	});

	it('a rejection carries the reason; without one it ends at the name', () => {
		expect(
			decisionLine(
				fakeApproval({
					state: 'rejected',
					decided_by_name: 'Neha',
					decision_reason: 'Margin too thin'
				})
			)
		).toBe('Rejected by Neha: Margin too thin');
		expect(
			decisionLine(
				fakeApproval({ state: 'rejected', decided_by_name: '', decision_reason: undefined })
			)
		).toBe('Rejected by an approver:');
	});

	it('a withdrawal says the requester withdrew it', () => {
		expect(decisionLine(fakeApproval({ state: 'withdrawn' }))).toBe('Withdrawn by the requester.');
	});
});

describe('approvalMeter', () => {
	it('fills to the limit out of the value asked, in the units of its kind', () => {
		expect(approvalMeter({ kind: 'discount', value: 800, limit: 500 })).toMatchObject({
			value: 500,
			max: 800,
			label: "8% asked; the requester's limit is 5%"
		});
	});

	it('a value of zero never makes an empty-range bar', () => {
		expect(approvalMeter({ kind: 'write_off', value: 0, limit: 0 }).max).toBe(1);
	});
});

describe('approvalSections', () => {
	it('a caller who decides nothing in Orders still sees the permission queue and all their own boxes', () => {
		const sections = approvalSections(() => false);
		expect(sections.map((s) => `${s.box}/${s.kind}`)).toEqual([
			'queue/permissions',
			'mine/permissions',
			'mine/discounts',
			'mine/write-offs',
			'mine/email-changes',
			'mine/stock-changes'
		]);
	});

	it('a discount decider also gets that queue, but not the write-off one', () => {
		const sections = approvalSections((kind) => kind === 'discounts');
		expect(sections.map((s) => `${s.box}/${s.kind}`)).toContain('queue/discounts');
		expect(sections.map((s) => `${s.box}/${s.kind}`)).not.toContain('queue/write-offs');
	});
});
