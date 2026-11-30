import { describe, expect, it } from 'vitest';
import type { TargetNode } from '#lib/features/targets/schemas.ts';
import {
	addMonths,
	calendarAt,
	changedPlans,
	copiedFromLastMonth,
	daysInMonth,
	daysLeft,
	elapsedShare,
	nodeLines,
	openMonthsOf,
	pastMonths,
	quarterName,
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
	can_set: true,
	...over
});

describe('the company calendar', () => {
	it('is the business day in India, whatever the zone of the machine (review TGR-I10)', () => {
		// 30 November 20:00 UTC is already 1 December 01:30 in India
		expect(calendarAt(new Date('2026-11-30T20:00:00Z'))).toEqual({ thisMonth: '2026-12', day: 1 });
		expect(calendarAt(new Date('2026-11-30T18:00:00Z'))).toEqual({ thisMonth: '2026-11', day: 30 });
	});

	it('moves a month across a year end and counts its days', () => {
		expect(addMonths('2026-11', 2)).toBe('2027-01');
		expect(addMonths('2026-01', -1)).toBe('2025-12');
		expect(daysInMonth('2026-02')).toBe(28);
		expect(daysLeft({ thisMonth: '2026-11', day: 24 })).toBe(6);
	});

	it('counts the quarter on the Indian financial year (Q1 is April to June)', () => {
		expect(quarterOf('2026-11')).toMatchObject({
			from: '2026-10',
			to: '2026-12',
			quarter: 3,
			fyStart: 2026
		});
		expect(quarterOf('2026-02')).toMatchObject({
			from: '2026-01',
			to: '2026-03',
			quarter: 4,
			fyStart: 2025
		});
		expect(quarterOf('2026-04').from).toBe('2026-04');
		expect(quarterName('2026-11')).toEqual({ quarter: 3, start: '2026', end: '27' });
		expect(quarterName('2099-05')).toEqual({ quarter: 1, start: '2099', end: '00' });
	});

	it('offers the quarter’s months still open and the twelve months before this one', () => {
		expect(openMonthsOf('2026-11')).toEqual(['2026-11', '2026-12']);
		expect(openMonthsOf('2026-10')).toEqual(['2026-10', '2026-11', '2026-12']);
		const past = pastMonths({ thisMonth: '2026-02', day: 1 });
		expect(past[0]).toBe('2026-01');
		expect(past).toHaveLength(12);
		expect(past[11]).toBe('2025-02');
	});

	it('reads one month for the month view and the grid, the quarter for the quarter', () => {
		const cal = { thisMonth: '2026-11', day: 29 };
		expect(viewRange('month', cal)).toEqual({ from: '2026-11', to: '2026-11' });
		expect(viewRange('quarter', cal)).toEqual({ from: '2026-10', to: '2026-12' });
		expect(viewRange('set', cal, '2026-12')).toEqual({ from: '2026-12', to: '2026-12' });
	});

	it('knows how far through a range the company’s day is', () => {
		const range = { from: '2026-11', to: '2026-11' };
		expect(elapsedShare(range, { thisMonth: '2026-11', day: 15 })).toBeCloseTo(0.5, 1);
		expect(elapsedShare(range, { thisMonth: '2026-10', day: 31 })).toBe(0);
		expect(elapsedShare(range, { thisMonth: '2027-01', day: 1 })).toBe(1);
		// a quarter: October and November done, 1 of December's 31 days
		expect(
			elapsedShare({ from: '2026-10', to: '2026-12' }, { thisMonth: '2026-12', day: 1 })
		).toBeCloseTo(62 / 92, 3);
	});
});

describe('a row and the detail numbers', () => {
	it('says what is achieved of the target and what is to go, from the team roll-up', () => {
		const row = targetRow(
			node({ team_target_paise: 100000000, team_achieved_paise: 80000000 }),
			0.8
		);
		expect(row.achievedLabel).toBe('₹8L');
		expect(row.targetLabel).toBe('₹10L');
		expect(row.toGoLabel).toBe('₹2L');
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
		expect(row.targetLabel).toBeNull();
		expect(row.achievedLabel).toBe('₹50K');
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

	it('copies last month only for the members who had a target then, never clearing anyone (review TGR-I9)', () => {
		const rows = [
			node({ membership_id: 'asha', target_paise: 65000000 }), // set early this month, none last month
			node({ membership_id: 'bina', target_paise: null }),
			node({ membership_id: 'neha', target_paise: null }) // a new joiner
		];
		const last = new Map<string, number | null>([
			['asha', null],
			['bina', 30000000]
		]);
		const copied = copiedFromLastMonth(rows, last);
		expect(copied).toEqual({ bina: 30000000 });
		// so the save sends Bina's copied target, and never a null that clears Asha's
		expect(changedPlans(rows, new Map(Object.entries(copied)))).toEqual([
			{ membership_id: 'bina', value_paise: 30000000, expected_version: 2 }
		]);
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
