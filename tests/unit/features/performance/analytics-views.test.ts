import { parseDate } from '@internationalized/date';
import { describe, expect, it } from 'vitest';
import { barHeights } from '#lib/components/data/charts/bar-heights.ts';
import {
	boardValue,
	changePercent,
	growthParams,
	growthValue,
	leaderboardParams,
	periodParams,
	scorecardRows,
	today
} from '#lib/features/performance/analytics-views.ts';
import { Scorecards } from '#lib/api/generated/contract/analytics.ts';
import { fake } from '../../../support/fake/vitest.ts';

const day = parseDate('2026-12-26');
const q = (s: string) => new URLSearchParams(s);

describe('analytics view-models', () => {
	it('takes the business day in India', () => {
		expect(today(new Date('2026-12-25T20:00:00Z')).toString()).toBe('2026-12-26');
	});

	it('reads the period from the URL, else this month', () => {
		expect(periodParams(q(''), day)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
		expect(periodParams(q('from=2026-01-01&to=bad&compare=nope'), day)).toEqual({
			from: '2026-12-01',
			to: '2026-12-31'
		});
		expect(periodParams(q('from=2026-01-01&to=2026-01-31&compare=previous_year'), day)).toEqual({
			from: '2026-01-01',
			to: '2026-01-31',
			compare: 'previous_year'
		});
	});

	it('defaults and validates the leaderboard query', () => {
		expect(leaderboardParams(q('metric=x'), day)).toMatchObject({
			metric: 'sales',
			board: 'company'
		});
		expect(leaderboardParams(q('metric=calls&board=team'), day)).toMatchObject({
			metric: 'calls',
			board: 'team'
		});
	});

	it('takes only an offered financial year, comparing with the one before', () => {
		expect(growthParams(q('fy=1999-00'), day)).toEqual({ fy: '2026-27' });
		expect(growthParams(q('fy=2025-26&compare=true'), day)).toEqual({
			fy: '2025-26',
			compare_fy: '2024-25'
		});
	});

	it('formats values by metric', () => {
		expect(growthValue('conversion_bps', 1250)).toBe('12.5%');
		expect(growthValue('customers_new', undefined)).toBe('—');
		expect(growthValue('net_paise', 100)).toContain('₹');
		expect(boardValue('calls', 3)).toBe('3');
		expect(changePercent(150, 100)).toBe(50);
		expect(changePercent(1, 0)).toBeUndefined();
		expect(barHeights([0, 5, 10, -1])).toEqual([0, 0.5, 1, 0]);
		expect(barHeights([0])).toEqual([0]);
	});

	it('hides leavers unless asked, with the own share of the sales target', () => {
		const data = fake(Scorecards, { basis: 'billed' });
		const node = fake(Scorecards.shape.nodes.element, { left: false, sales_target_paise: 1000 });
		node.own.net_invoiced_paise = 500;
		const nodes = [node, { ...node, membership_id: 'gone', left: true }];
		expect(scorecardRows({ ...data, nodes }, false)).toHaveLength(1);
		expect(scorecardRows({ ...data, nodes }, true)).toHaveLength(2);
		expect(scorecardRows({ ...data, nodes }, false)[0]?.targetBps).toBe(5000);
	});

	it('keeps a leaver someone shown still reports to', () => {
		const node = fake(Scorecards.shape.nodes.element, { left: false });
		const nodes = [
			{ ...node, membership_id: 'boss', left: true },
			{ ...node, membership_id: 'rep', reports_to: 'boss' },
			{ ...node, membership_id: 'old', reports_to: 'boss', left: true }
		];
		const rows = scorecardRows(fake(Scorecards, { nodes }), false);
		expect(rows.map((r) => r.node.membership_id)).toEqual(['boss', 'rep']);
	});
});
