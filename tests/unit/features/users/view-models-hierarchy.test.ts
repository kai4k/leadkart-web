import { describe, expect, it } from 'vitest';
import { orgLevelParams } from '#lib/features/users/view-models-hierarchy.ts';

const MANAGER = '22222222-2222-4222-8222-222222222222';

describe('orgLevelParams: what one level of the org tree asks Go', () => {
	it('the top level is the active members with no manager', () => {
		expect(orgLevelParams({ kind: 'roots' })).toEqual({
			status: 'active',
			filters: { manager: 'none' }
		});
	});

	it("a member's level is their active direct reports (Go's reports_to)", () => {
		expect(orgLevelParams({ kind: 'reports', managerId: MANAGER })).toEqual({
			status: 'active',
			filters: { reports_to: MANAGER }
		});
	});

	it('the leavers level is the active members whose manager has left (Go decides who has)', () => {
		expect(orgLevelParams({ kind: 'leavers' })).toEqual({
			status: 'active',
			filters: { manager: 'inactive' }
		});
	});
});
