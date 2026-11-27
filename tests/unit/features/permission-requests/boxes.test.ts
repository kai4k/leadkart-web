/** The two boxes of the Permission requests app and the row each request makes in its list. */
import { describe, expect, it } from 'vitest';
import {
	PERMISSION_REQUEST_BOXES,
	permissionRequestRow
} from '#lib/features/permission-requests/view-models.ts';

const request = (over: Record<string, unknown> = {}) =>
	({
		id: '00000000-0000-4000-8000-000000000001',
		tenant_id: '00000000-0000-4000-8000-000000000900',
		requester_membership_id: '00000000-0000-4000-8000-000000000005',
		permission: 'crm.leads.reassign',
		duration_days: 30,
		reason: 'Cover the Indore leads while Ravi is on leave',
		state: 'pending',
		created_at: '2026-11-20T10:00:00+05:30',
		updated_at: '2026-11-20T10:00:00+05:30',
		...over
	}) as never;

describe('the boxes', () => {
	it('my requests is what Go calls the requester role, the queue is the approver role', () => {
		expect(PERMISSION_REQUEST_BOXES.mine).toEqual({ label: 'My requests', role: 'requester' });
		expect(PERMISSION_REQUEST_BOXES.queue).toEqual({
			label: 'Awaiting my decision',
			role: 'approver'
		});
	});
});

describe('a request as a list row', () => {
	it('names the permission, the reason, how long it is for, and its state', () => {
		const row = permissionRequestRow(
			request({ permission: 'crm.leads.read_all' }),
			'View every lead in the tenant'
		);
		expect(row).toEqual({
			id: '00000000-0000-4000-8000-000000000001',
			title: 'View every lead in the tenant',
			permission: 'crm.leads.read_all',
			sub: 'Cover the Indore leads while Ravi is on leave',
			meta: '30 days',
			stateLabel: 'Pending',
			stateVariant: 'warning'
		});
	});

	it('a request with no end says so, a one day request says one day', () => {
		expect(permissionRequestRow(request({ duration_days: 0 }), 'x').meta).toBe('Indefinite');
		expect(permissionRequestRow(request({ duration_days: 1 }), 'x').meta).toBe('1 day');
	});

	it('a decided request carries its state', () => {
		expect(permissionRequestRow(request({ state: 'denied' }), 'x')).toMatchObject({
			stateLabel: 'Denied',
			stateVariant: 'danger'
		});
	});
});
