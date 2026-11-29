import { describe, expect, it } from 'vitest';
import type { TargetNode } from '#lib/features/targets/schemas.ts';
import {
	addMonths,
	changedPlans,
	daysInMonth,
	elapsedShare,
	monthOf,
	nodeLines,
	quarterOf,
	spreadEvenly,
	targetNumbers,
	targetRow,
	viewRange
} from '#lib/features/targets/view-models.ts';

const node = (over: Partial<TargetNode> = {}): TargetNode => ({
	membership_id: 'm1',
	person_id: 'p1',
	name: 'Priya Nair',
	active: true,
	depth: 0,
	target_paise: 65000000,
	achieved_paise: 51000000,
	team_target_paise: 65000000,
	team_achieved_paise: 51000000,
	version: 2,
	products: [],
	...over
});

describe('months and quarters', () => {
	it('names the month and moves it across a year end', () => {
		expect(monthOf(new Date(2026, 10, 29))).toBe('2026-11');
		expect(addMonths('2026-11', 2)).toBe('2027-01');
		expect(addMonths('2026-01', -1)).toBe('2025-12');
		expect(daysInMonth('2026-02')).toBe(28);
	});

	it('counts the quarter on the Indian financial year (Q1 is April to June)', () => {
		expect(quarterOf(new Date(2026, 10, 29))).toEqual({
			from: '2026-10',
			to: '2026-12',
			label: 'Q3 FY 2026-27'
		});
		expect(quarterOf(new Date(2026, 1, 3))).toEqual({
			from: '2026-01',
			to: '2026-03',
			label: 'Q4 FY 2025-26'
		});
		expect(quarterOf(new Date(2026, 3, 1)).from).toBe('2026-04');
	});

	it('reads one month for the month view and the grid, the quarter for the quarter', () => {
		const now = new Date(2026, 10, 29);
		expect(viewRange('month', now)).toEqual({ from: '2026-11', to: '2026-11' });
		expect(viewRange('quarter', now)).toEqual({ from: '2026-10', to: '2026-12' });
		expect(viewRange('set', now, '2026-12')).toEqual({ from: '2026-12', to: '2026-12' });
	});

	it('knows how far through a range a day is', () => {
		const range = { from: '2026-11', to: '2026-11' };
		expect(elapsedShare(range, new Date(2026, 10, 16))).toBeCloseTo(0.5, 1);
		expect(elapsedShare(range, new Date(2026, 9, 1))).toBe(0);
		expect(elapsedShare(range, new Date(2027, 0, 1))).toBe(1);
	});
});

describe('a row and the detail numbers', () => {
	it('says what is achieved of the target and what is to go, from the team roll-up', () => {
		const row = targetRow(
			node({ team_target_paise: 100000000, team_achieved_paise: 80000000 }),
			0.8
		);
		expect(row.amountLabel).toBe('₹8L of ₹10L');
		expect(row.toGoLabel).toBe('₹2L to go');
		expect(row.percent).toBe(80);
		expect(row.tone).toBe('neutral');
	});

	it('is amber only while a member is well behind the pace, never before or after the period', () => {
		const behind = node({ team_achieved_paise: 10000000 });
		expect(targetRow(behind, 0.8).tone).toBe('warning');
		expect(targetRow(behind, 0).tone).toBe('neutral');
		expect(targetRow(behind, 1).tone).toBe('neutral');
	});

	it('shows no percentage and no to-go for a member with no target', () => {
		const row = targetRow(
			node({
				target_paise: null,
				team_target_paise: null,
				achieved_paise: 5000000,
				team_achieved_paise: 5000000
			}),
			0.5
		);
		expect(row.percent).toBeNull();
		expect(row.toGoLabel).toBeNull();
		expect(row.amountLabel).toBe('₹50K');
	});

	it('works out the target, achieved, to go and what each remaining day has to bring', () => {
		expect(targetNumbers(node(), 6)).toEqual({
			targetPaise: 65000000,
			achievedPaise: 51000000,
			toGoPaise: 14000000,
			perDayPaise: 2333334
		});
		expect(targetNumbers(node({ achieved_paise: 70000000 }), 6).toGoPaise).toBe(0);
		expect(targetNumbers(node(), 0).perDayPaise).toBeNull();
		expect(targetNumbers(node({ target_paise: null }), 6)).toMatchObject({
			toGoPaise: null,
			perDayPaise: null
		});
	});
});

describe('the grid', () => {
	it('spreads a quarter over its months so they add up exactly', () => {
		expect(spreadEvenly(100, 3)).toEqual([33, 33, 34]);
		expect(spreadEvenly(90000000, 3)).toEqual([30000000, 30000000, 30000000]);
		expect(spreadEvenly(5, 0)).toEqual([]);
	});

	it('sends only the plans that changed, each with the version it was read at', () => {
		const nodes = [
			node(),
			node({ membership_id: 'm2', target_paise: null, version: 0 }),
			node({ membership_id: 'm3', version: 1 })
		];
		const typed = new Map<string, number | null>([
			['m1', 65000000], // unchanged
			['m2', 40000000], // a new target
			['m3', null] // cleared
		]);
		expect(changedPlans(nodes, typed)).toEqual([
			{ membership_id: 'm2', value_paise: 40000000, expected_version: 0 },
			{ membership_id: 'm3', value_paise: null, expected_version: 1 }
		]);
	});

	it('sends the product lines of a member whose lines were edited, keeping the stored value', () => {
		const lines = new Map([['m1', [{ product_id: 'p1', name: 'Azee 250', quantity: 40 }]]]);
		expect(changedPlans([node()], new Map(), lines)).toEqual([
			{
				membership_id: 'm1',
				value_paise: 65000000,
				lines: [{ product_id: 'p1', quantity: 40 }],
				expected_version: 2
			}
		]);
		expect(changedPlans([node()], new Map(), new Map())).toEqual([]);
	});

	it('reads a node’s product lines back for the editor', () => {
		const n = node({
			products: [{ product_id: 'p1', name: 'Azee 250', target_qty: 100, sold_qty: 60 }]
		});
		expect(nodeLines(n)).toEqual([{ product_id: 'p1', name: 'Azee 250', quantity: 100 }]);
	});
});
