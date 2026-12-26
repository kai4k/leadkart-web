/**
 * What an open member asks Go for beside their own detail (MemberDetail's Profile tab): the manager's name from one
 * names read, and their reporting-line history. ONE place for every spec that opens a member, so the next read the
 * pane adds is registered here once.
 */
import { exact, fake, fakeHandoverPreview } from '../../support/fake/playwright';
import {
	HandoverSummaryResponse,
	TasksHandoverSummaryResponse
} from '../../../src/lib/api/generated/openapi-zod';

export interface NamedMember {
	membership_id: string;
	display_name: string;
	status?: 'active' | 'inactive' | 'left';
}

/** A leaver who holds no open task: what the Hand over tab's tasks panel reads (a caller who may hand tasks over). */
export function noTasksToHandOver(membershipId: string) {
	return [
		{
			method: 'GET' as const,
			path: '/api/v1/tasks/work-items',
			status: 200,
			body: { items: [], has_more: false, sort: 'due:asc' }
		},
		{
			method: 'GET' as const,
			path: '/api/v1/tasks/work-items/handover-summary',
			status: 200,
			body: fake(
				TasksHandoverSummaryResponse,
				{
					assignee_membership_id: membershipId,
					open: 0,
					open_by_state: { pending: 0, in_progress: 0, overdue: 0 }
				},
				{ seed: `tasks-handover:${membershipId}` }
			)
		}
	];
}

/** What deactivating a member would do, read for the deactivate dialog's tray (ADR 0077): a team lead, two reports, one request each way, three teammates. */
export function handoverPreviewRead(membershipId: string) {
	return {
		method: 'GET' as const,
		path: `/api/v1/users/${membershipId}/handover-previews`,
		status: 200,
		body: fakeHandoverPreview({
			effective_manager: '00000000-0000-4000-8000-0000000001ff',
			work_manager: '00000000-0000-4000-8000-0000000001ff',
			direct_reports: 2,
			pending_requests_raised: 1,
			requests_waiting_on_them: 1,
			auto_candidates: 3
		})
	};
}

/**
 * What a member holds today, read for the deactivate dialog's tray (a caller who may read leads and tasks):
 * `leads` open leads (all "new") and `tasks` open tasks.
 */
export function holdingsReads(membershipId: string, holds: { leads: number; tasks: number }) {
	return [
		{
			method: 'GET' as const,
			path: '/api/v1/crm/leads/handover-summary',
			status: 200,
			body: fake(HandoverSummaryResponse, {
				assignee_membership_id: membershipId,
				leads_by_stage: exact(holds.leads > 0 ? { new: holds.leads } : {}),
				pending_reminders: 0
			})
		},
		{
			method: 'GET' as const,
			path: '/api/v1/tasks/work-items/handover-summary',
			status: 200,
			body: fake(
				TasksHandoverSummaryResponse,
				{
					assignee_membership_id: membershipId,
					open: holds.tasks,
					open_by_state: holds.tasks > 0 ? { pending: holds.tasks } : {}
				},
				{ seed: `tasks-holdings:${membershipId}` }
			)
		}
	];
}

/** Who still reports to a leaver (the Team list's `GET /users?manager=left`, its "Manager left" flags): nobody. */
export const NO_LEAVER_REPORTS = {
	method: 'GET' as const,
	path: '/api/v1/users',
	query: { manager: 'left' },
	status: 200,
	body: { users: [], has_more: false }
};

export function memberReads(membershipId: string, named: readonly NamedMember[] = []) {
	return [
		{
			method: 'GET' as const,
			path: '/api/v1/users/names',
			status: 200,
			body: {
				names: named.map((m) => ({
					id: m.membership_id,
					display_name: m.display_name,
					status: m.status ?? 'active'
				}))
			}
		},
		{
			method: 'GET' as const,
			path: `/api/v1/users/${membershipId}/reporting-history`,
			status: 200,
			body: { changes: [], has_more: false }
		}
	];
}
