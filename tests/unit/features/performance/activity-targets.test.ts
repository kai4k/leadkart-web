import { describe, expect, it } from 'vitest';
import { ActivityTargetsMember } from '#lib/api/generated/contract/analytics.ts';
import {
	changedPlans,
	copyLastMonth,
	quarterPeriod,
	targetsMet
} from '#lib/features/performance/view-models.ts';
import { fake } from '../../../support/fake/vitest.ts';

const member = (targets: Record<string, number>, achieved: Record<string, number> = {}) =>
	fake(ActivityTargetsMember, {
		membership_id: '11111111-1111-4111-8111-111111111111',
		version: 3,
		targets,
		achieved
	});

describe('activity targets', () => {
	it('reads a quarter as YYYY-Qn of the Indian financial year', () => {
		expect(quarterPeriod('2026-04')).toBe('2026-Q1');
		expect(quarterPeriod('2027-02')).toBe('2026-Q4');
	});

	it('copy last month fills empty cells only', () => {
		const rows = [member({ calls: 10 })];
		const edits = copyLastMonth(rows, [member({ calls: 99, orders: 5 })], {});
		expect(edits).toEqual({ [rows[0]!.membership_id]: { orders: 5 } });
	});

	it('sends only changed metrics with the version read, null to clear', () => {
		const row = member({ calls: 10, orders: 2 });
		const id = row.membership_id;
		expect(changedPlans([row], { [id]: { calls: 10, orders: null, quotations: 4 } })).toEqual([
			{ membership_id: id, version: 3, targets: { quotations: 4, orders: null } }
		]);
		expect(changedPlans([row], { [id]: { calls: 10 } })).toEqual([]);
	});

	it('counts the targets met', () => {
		expect(targetsMet(member({ calls: 10, orders: 2 }, { calls: 12 }))).toEqual({
			met: 1,
			set: 2
		});
	});
});
