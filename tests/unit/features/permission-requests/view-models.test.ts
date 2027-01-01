import { describe, expect, it } from 'vitest';
import {
	decisionControls,
	permissionRequestRow,
	permissionRequestState
} from '#lib/features/permission-requests/view-models.ts';
import { permissionDescription } from '#lib/features/roles/permissions-catalogue.ts';
import { fakePermissionRequest } from '../../../support/fake/vitest.ts';

describe('permissionRequestState', () => {
	it.each([
		['pending', 'Pending', 'warning'],
		['approved', 'Approved', 'success'],
		['denied', 'Denied', 'danger'],
		['cancelled', 'Cancelled', 'neutral']
	] as const)('%s -> %s (%s)', (state, label, variant) => {
		expect(permissionRequestState(state)).toEqual({ label, variant });
	});

	it('an unknown state renders raw in a neutral badge', () => {
		// @ts-expect-error a state Go does not send
		expect(permissionRequestState('expired')).toEqual({
			label: 'expired',
			variant: 'neutral'
		});
	});
});

describe('a request as people read it (RW2-I11, M20)', () => {
	const req = fakePermissionRequest(
		{
			id: 'r1',
			permission: 'crm.leads.read_all',
			reason: 'Cover Indore',
			duration_days: 90,
			state: 'pending',
			requester_membership_id: 'm1'
		},
		{ lenient: true }
	);

	it('names the permission by what it allows, not by its key', () => {
		expect(permissionDescription('crm.leads.read_all')).toBe('View every lead in the tenant');
		expect(permissionDescription('crm.unknown.thing')).toBe('crm.unknown.thing');
	});

	it('a row says what was asked for, why, for how long, and who asked', () => {
		const label = permissionDescription('crm.leads.read_all');
		expect(permissionRequestRow(req, label, 'Ravi Kumar')).toMatchObject({
			title: 'View every lead in the tenant',
			permission: 'crm.leads.read_all',
			sub: 'Cover Indore',
			meta: 'Ravi Kumar · 90 days'
		});
		expect(permissionRequestRow(req, label).meta).toBe('90 days');
	});
});

describe("decisionControls (from the server's answer; no client-side rank logic)", () => {
	const req = (over: Parameters<typeof fakePermissionRequest>[0] = {}) =>
		fakePermissionRequest(
			{ id: 'r1', state: 'pending', requester_membership_id: 'someone-else', ...over },
			{ lenient: true }
		);
	const queued = (can_approve: boolean) =>
		fakePermissionRequest({ id: 'r1', can_approve }, { lenient: true });

	it('Deny for every pending request the caller did not submit (Go shows the detail only to the requester or someone who may deny); Approve only when the queue says can_approve', () => {
		expect(decisionControls(req(), 'me', queued(true))).toEqual({
			canDeny: true,
			canApprove: true
		});
		expect(decisionControls(req(), 'me', queued(false))).toEqual({
			canDeny: true,
			canApprove: false
		});
	});

	it('Deny needs no queue scan: the queue being unknown or not listing it removes Approve only', () => {
		expect(decisionControls(req(), 'me', null)).toEqual({ canDeny: true, canApprove: false });
		expect(decisionControls(req(), 'me', undefined)).toEqual({ canDeny: true, canApprove: false });
	});

	it("nothing for a settled request or the caller's own", () => {
		expect(decisionControls(req({ state: 'approved' }), 'me', queued(true))).toEqual({
			canDeny: false,
			canApprove: false
		});
		expect(decisionControls(req({ requester_membership_id: 'me' }), 'me', queued(true))).toEqual({
			canDeny: false,
			canApprove: false
		});
	});
});
