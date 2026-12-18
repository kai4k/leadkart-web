/** The applications of Go's log as lines: a reversal is folded into the application it undoes. */
import { describe, expect, it } from 'vitest';
import { PurchaseCreditApplication } from '#lib/api/generated/index.ts';
import { applicationRows, authorsOf, showsFor } from '#lib/features/credit/view-models.ts';
import { fake } from '../../../support/fake/vitest.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const fakeApp = (over: Record<string, unknown>) =>
	fake(PurchaseCreditApplication, {
		source_kind: 'payment',
		target_kind: 'bill',
		source_number: 'PAY-0001',
		target_number: 'BILL-9',
		created_by_support: false,
		created_by_membership_id: id(90),
		...over
	} as never);
const nameOf = (m: string) => (m === id(90) ? 'Asha' : 'someone');

describe('applicationRows', () => {
	it('folds a reversal into the application it undid, with its day and reason', () => {
		const original = fakeApp({ id: id(1), reversed_by_id: id(2), amount_paise: 5000 });
		const reversal = fakeApp({
			id: id(2),
			reverses_id: id(1),
			reason: 'wrong bill',
			applied_on: '2026-12-02',
			created_by_membership_id: undefined,
			created_by_support: true
		});
		// newest first: the reversal is read before the application it undid
		const rows = applicationRows([reversal, original], nameOf);
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({
			id: id(1),
			amountPaise: 5000,
			by: 'Asha',
			undone: { on: '2026-12-02', reason: 'wrong bill', by: 'LeadKart support' }
		});
	});

	it('a live application is not undone; documents are labelled as people know them', () => {
		const [row] = applicationRows(
			[fakeApp({ id: id(1), source_kind: 'opening', source_number: '', target_number: 'BILL-9' })],
			nameOf
		);
		expect(row?.undone).toBeUndefined();
		expect(row?.source.label).toBe('Opening balance');
		expect(row?.target.label).toBe('Bill BILL-9');
	});

	it('names the members who did it, never LeadKart support', () => {
		expect(
			authorsOf([
				fakeApp({ id: id(1) }),
				fakeApp({ id: id(2), created_by_support: true, created_by_membership_id: undefined })
			])
		).toEqual([id(90)]);
	});

	it('shows the other end of a source’s list, and of a target’s', () => {
		expect(showsFor({ source_id: 'a' })).toBe('target');
		expect(showsFor({ target_id: 'a' })).toBe('source');
		expect(showsFor({ party_id: 'a' })).toBe('both');
	});
});
