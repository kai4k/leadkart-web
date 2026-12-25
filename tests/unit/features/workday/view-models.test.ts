import { describe, expect, it } from 'vitest';
import { clockOf, rulesForm, rulesPatch } from '#lib/features/workday/view-models.ts';
import { WorkdayPolicyDto } from '#lib/api/generated/contract/people.ts';
import { fake } from '../../../support/fake/vitest.ts';

describe('workday rules form', () => {
	it('round-trips minutes and weekdays between the policy and the form', () => {
		const policy = fake(WorkdayPolicyDto, {
			version: 3,
			work_start_minute: 570,
			late_grace_minutes: 15,
			half_day_min_minutes: 240,
			full_day_min_minutes: 480,
			weekly_off_weekdays: [0],
			saturday_off_weeks: [4, 2],
			leave_year_start_month: 4
		});
		expect(clockOf(5)).toBe('00:05');
		expect(rulesForm(policy).work_start).toBe('09:30');
		expect(rulesPatch(3, rulesForm(policy))).toEqual({
			expected_version: 3,
			work_start_minute: 570,
			late_grace_minutes: 15,
			half_day_min_minutes: 240,
			full_day_min_minutes: 480,
			weekly_off_weekdays: [0],
			saturday_off_weeks: [2, 4],
			leave_year_start_month: 4
		});
	});
});
