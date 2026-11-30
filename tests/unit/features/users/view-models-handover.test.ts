import { describe, expect, it } from 'vitest';
import { ValidationError } from '#lib/api/errors.ts';
import {
	autoHint,
	handoverMoving,
	handoverNameIds,
	handoverPollDelay,
	handoverRequest,
	handoverRows,
	handoverSummaryLines,
	handoverTrayLines,
	handoverWaits,
	holdingsLines,
	managerChoice,
	nameLookup
} from '#lib/features/users/view-models-handover.ts';
import { deactivateFieldError } from '#lib/features/users/deactivate-errors.ts';
import type { HandoverPreview } from '#lib/features/users/types.ts';
import { permissionRequestStateOf } from '#lib/features/permission-requests/view-models.ts';
import {
	fakeHandoverPreview,
	fakePermissionRequest,
	fakeUserHandover
} from '../../../support/fake/vitest.ts';

const LEAD = '0190a000-0000-7000-8000-00000000000a';
const UP = '0190a000-0000-7000-8000-00000000000b';
const RAVI = '0190a000-0000-7000-8000-00000000000c';
const names = new Map([
	[LEAD, { display_name: 'Asha Rao' }],
	[UP, { display_name: 'Dev Mehta' }],
	[RAVI, { display_name: 'Ravi Kumar' }]
]);
const nameOf = nameLookup(names);
const preview = (over: Partial<HandoverPreview> = {}): HandoverPreview =>
	fakeHandoverPreview({
		direct_reports: 0,
		pending_requests_raised: 0,
		requests_waiting_on_them: 0,
		auto_candidates: 3,
		...over
	});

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
		expect(handoverTrayLines(preview())).toEqual([]);
	});

	it('counts what the deactivation settles, singular and plural', () => {
		expect(
			handoverTrayLines(
				preview({ direct_reports: 1, pending_requests_raised: 2, requests_waiting_on_them: 1 })
			)
		).toEqual([
			'1 person reports to them',
			'2 permission requests they raised will be cancelled',
			"1 request waits on them: each goes to the requester's new manager"
		]);
	});

	it('says what they hold without "moving with them" (LVR-M12)', () => {
		expect(holdingsLines({ leadsByStage: { new: 2, won: 1 }, reminders: 1, openTasks: 1 })).toEqual(
			{
				leads: 'They hold 3 leads, with 1 follow-up',
				tasks: 'They hold 1 open task'
			}
		);
		expect(holdingsLines({ leadsByStage: { new: 1 } })).toEqual({
			leads: 'They hold 1 lead',
			tasks: null
		});
		expect(holdingsLines({})).toEqual({ leads: null, tasks: null });
	});
});

describe('the choices', () => {
	it('names the team lead, and the next manager up when the team lead cannot take the work', () => {
		expect(managerChoice(undefined, nameOf)).toEqual({ label: 'Their team lead' });
		expect(managerChoice(preview({ effective_manager: LEAD, work_manager: LEAD }), nameOf)).toEqual(
			{
				label: 'Their team lead, Asha Rao'
			}
		);
		expect(managerChoice(preview({ effective_manager: LEAD, work_manager: UP }), nameOf)).toEqual({
			label: 'Their team lead, Asha Rao',
			hint: 'Dev Mehta takes the work: the nearest who can work leads and tasks'
		});
		expect(managerChoice(preview({ effective_manager: LEAD }), nameOf).hint).toBe(
			'Nobody above them can work leads and tasks: the work will wait for an owner'
		);
	});

	it('counts the teammates in the right number', () => {
		expect(autoHint(undefined)).toBeUndefined();
		expect(autoHint(preview({ auto_candidates: 0 }))).toBe('No teammate can take the work');
		expect(autoHint(preview({ auto_candidates: 1 }))).toBe('The lightest-loaded of 1 teammate');
		expect(autoHint(preview({ auto_candidates: 4 }))).toBe('The lightest-loaded of 4 teammates');
	});
});

describe("Go's deactivation 422s on the dialog's fields (LVR-M13)", () => {
	it('puts the receiver refusal on work_member and the manager refusal on reports_to', () => {
		const receiver = new ValidationError(
			{ 'handover.work.membership_id': 'lacks_permission' },
			422
		);
		receiver.code = 'assignee_not_eligible';
		const mapped = deactivateFieldError(receiver) as ValidationError;
		expect(mapped.fields).toEqual({ work_member: 'form.errors.handoverMemberLacksPermission' });
		expect(mapped.code).toBe('assignee_not_eligible');

		const manager = new ValidationError({}, 422);
		manager.code = 'manager_not_eligible';
		expect((deactivateFieldError(manager) as ValidationError).fields).toEqual({
			reports_to: 'form.errors.handoverReportsToNotEligible'
		});
	});

	it('leaves any other failure as it came', () => {
		const other = new ValidationError({ reason: 'required' }, 422);
		expect(deactivateFieldError(other)).toBe(other);
		const plain = new Error('boom');
		expect(deactivateFieldError(plain)).toBe(plain);
	});
});

describe('the handover tray rows', () => {
	it('is running for a kind its module has not reported, and did not finish once it needs attention', () => {
		expect(
			handoverRows(fakeUserHandover({ status: 'running', work: [] })).map((r) => r.statusLabel)
		).toEqual(['Running', 'Running']);
		const stuck = handoverRows(fakeUserHandover({ status: 'needs_attention', work: [] }));
		expect(stuck[0]).toMatchObject({
			detail: 'Did not finish',
			tone: 'warning',
			statusLabel: 'Needs attention'
		});
	});

	it('names the new owner, is done when everything moved and needs an owner when records stayed', () => {
		const rows = handoverRows(
			fakeUserHandover({
				status: 'needs_owner',
				work: [
					{ kind: 'leads', to: RAVI, chosen: 'auto', assigned: 40, left: 0 },
					{ kind: 'tasks', chosen: 'fallback', assigned: 0, left: 2 }
				]
			}),
			nameOf
		);
		expect(rows[0]).toMatchObject({
			label: 'Leads',
			detail: '40 moved to Ravi Kumar',
			statusLabel: 'Done'
		});
		expect(rows[1]).toMatchObject({
			label: 'Open tasks',
			detail: '0 moved, 2 still with them',
			tone: 'warning',
			statusLabel: 'Needs an owner'
		});
	});

	it('says the cancelled requests and where the reports went, and names the ids it needs', () => {
		const h = fakeUserHandover({
			status: 'done',
			requests_cancelled: 1,
			reports: { to: LEAD, moved: 2, skipped: 1 },
			work: [{ kind: 'leads', to: RAVI, chosen: 'manager', assigned: 1, left: 0 }]
		});
		expect(handoverSummaryLines(h, nameOf)).toEqual([
			'1 permission request cancelled, requester left',
			'2 reports moved under Asha Rao, 1 could not move'
		]);
		expect(handoverNameIds(h)).toEqual([RAVI, LEAD]);
	});
});

describe('the hand-over over time (LVR-I4, LVR-I10)', () => {
	it('flags work waiting for needs_owner and needs_attention, and keeps manual tools closed while running', () => {
		expect(['running', 'done', 'needs_owner', 'needs_attention'].map(handoverWaits)).toEqual([
			false,
			false,
			true,
			true
		]);
		expect(handoverMoving('running')).toBe(true);
		expect(handoverMoving('needs_attention')).toBe(false);
	});

	it('reads a running hand-over again with backoff, and stops once it settled or after the cap', () => {
		expect(handoverPollDelay('running', 0)).toBe(2000);
		expect(handoverPollDelay('running', 1)).toBe(2000);
		expect(handoverPollDelay('running', 2)).toBe(3000);
		expect(handoverPollDelay('running', 19)).toBe(30_000);
		expect(handoverPollDelay('running', 20)).toBe(false);
		expect(handoverPollDelay('done', 1)).toBe(false);
		expect(handoverPollDelay('needs_attention', 1)).toBe(false);
		expect(handoverPollDelay(undefined, 1)).toBe(false);
	});
});

describe('a request cancelled because its requester left', () => {
	it('says so from the typed cause, and a withdrawn one does not (LVR-M8)', () => {
		const left = fakePermissionRequest({ state: 'cancelled', cancel_cause: 'requester_left' });
		const withdrawn = fakePermissionRequest({ state: 'cancelled' });
		expect(permissionRequestStateOf(left).label).toBe('Cancelled · requester left');
		expect(permissionRequestStateOf(withdrawn).label).toBe('Cancelled');
	});
});
