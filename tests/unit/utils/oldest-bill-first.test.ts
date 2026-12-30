/** The oldest-first rule: Go's own case table decides, and the web runs the same cases. */
import { describe, expect, it } from 'vitest';
import table from '#lib/api/generated/oldest-first-cases.json';
import { fillInOrder, settleOldestFirst, type OpenBill } from '#lib/utils/oldest-bill-first.ts';

describe("Go's oldest-first cases", () => {
	for (const c of table.cases) {
		it(`Go's case: ${c.name}`, () => {
			const got = settleOldestFirst(
				c.credit_paise,
				c.bills.map((b) => ({ ...b, kind: 'bill' as const, number: b.id }))
			);
			expect(got.takes).toEqual(c.want);
			expect(got.left_paise).toBe(c.left_paise);
		});
	}
});

const bill = (id: string, due_on: string, bill_date: string, outstanding_paise: number): OpenBill =>
	Object.assign(
		{ id, kind: 'bill' as const, number: id },
		{ due_on, bill_date, outstanding_paise }
	);

describe('settleOldestFirst', () => {
	it('compares with < (bytes), never localeCompare, and does not reorder the caller’s list', () => {
		const bills = [
			bill('b', '2026-02-01', '2026-01-01', 10),
			bill('B', '2026-02-01', '2026-01-01', 10)
		];
		expect(settleOldestFirst(10, bills).takes).toEqual([{ id: 'B', amount_paise: 10 }]);
		expect(bills.map((b) => b.id)).toEqual(['b', 'B']);
	});
});

describe('fillInOrder', () => {
	it('fills the given order, each up to what it owes, and says what is left', () => {
		const got = fillInOrder(250, [
			{ id: 'x', outstanding_paise: 100 },
			{ id: 'y', outstanding_paise: 0 },
			{ id: 'z', outstanding_paise: 500 }
		]);
		expect(got).toEqual({
			takes: [
				{ id: 'x', amount_paise: 100 },
				{ id: 'z', amount_paise: 150 }
			],
			left_paise: 0
		});
	});
});
