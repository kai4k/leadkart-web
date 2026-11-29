import { describe, expect, it } from 'vitest';
import {
	handoverRequest,
	handoverRows,
	handoverTrayLines
} from '#lib/features/users/view-models-handover.ts';
import { permissionRequestStateOf } from '#lib/features/permission-requests/view-models.ts';
import { fakePermissionRequest, fakeUserHandover } from '../../../support/fake/vitest.ts';

describe('the handover request the deactivate dialog sends (ADR 0077)', () => {
	it('names the team lead and sends no manager for the reports by default', () => {
		expect(handoverRequest({ workTo: 'manager', workMember: '', reportsTo: '' })).toEqual({
			work: { to: 'manager' }
		});
	});

	it('carries the named member only for "someone else"', () => {
		const id = '0190a000-0000-7000-8000-000000000001';
		expect(handoverRequest({ workTo: 'member', workMember: id, reportsTo: '' })).toEqual({
			work: { to: 'member', membership_id: id }
		});
		// a stale pick is never sent with another choice
		expect(handoverRequest({ workTo: 'auto', workMember: id, reportsTo: '' })).toEqual({
			work: { to: 'auto' }
		});
	});

	it('carries the manager the reports move under', () => {
		const id = '0190a000-0000-7000-8000-000000000002';
		expect(handoverRequest({ workTo: 'auto', workMember: '', reportsTo: id })).toEqual({
			work: { to: 'auto' },
			reports_to_membership_id: id
		});
	});
});

describe('the counts tray', () => {
	it('says nothing before the preview lands or when there is nothing to settle', () => {
		expect(handoverTrayLines(undefined)).toEqual([]);
		expect(
			handoverTrayLines({
				direct_reports: 0,
				pending_requests_raised: 0,
				requests_waiting_on_them: 0,
				auto_candidates: 3
			})
		).toEqual([]);
	});

	it('counts what the deactivation settles, singular and plural', () => {
		expect(
			handoverTrayLines({
				direct_reports: 1,
				pending_requests_raised: 2,
				requests_waiting_on_them: 1,
				auto_candidates: 0
			})
		).toEqual([
			'1 person reports to them',
			'2 permission requests they raised will be cancelled',
			'1 request waiting on them go to their team lead'
		]);
	});
});

describe('the handover tray rows', () => {
	it('is running for a kind its module has not reported', () => {
		const rows = handoverRows(fakeUserHandover({ status: 'running', work: [] }));
		expect(rows.map((r) => r.statusLabel)).toEqual(['Running', 'Running']);
	});

	it('is done when everything moved and needs an owner when records stayed', () => {
		const rows = handoverRows(
			fakeUserHandover({
				status: 'needs_owner',
				work: [
					{ kind: 'leads', chosen: 'auto', assigned: 40, left: 0 },
					{ kind: 'tasks', chosen: 'fallback', assigned: 0, left: 2 }
				]
			})
		);
		expect(rows[0]).toMatchObject({ label: 'Leads', detail: '40 moved', statusLabel: 'Done' });
		expect(rows[1]).toMatchObject({
			label: 'Open tasks',
			detail: '0 moved, 2 still with them',
			tone: 'warning',
			statusLabel: 'Needs an owner'
		});
	});
});

describe('a request cancelled because its requester left', () => {
	it('says so, and a withdrawn one does not', () => {
		const left = fakePermissionRequest({ state: 'cancelled', decision_reason: 'requester_left' });
		const withdrawn = fakePermissionRequest({ state: 'cancelled' });
		expect(permissionRequestStateOf(left).label).toBe('Cancelled · requester left');
		expect(permissionRequestStateOf(withdrawn).label).toBe('Cancelled');
	});
});
