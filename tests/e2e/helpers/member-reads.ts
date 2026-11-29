/**
 * What an open member asks Go for beside their own detail (MemberDetail's Profile tab): the manager's name from one
 * names read, and their reporting-line history. ONE place for every spec that opens a member, so the next read the
 * pane adds is registered here once.
 */
import { fake } from '../../support/fake/playwright';
import { TasksHandoverSummaryResponse } from '../../../src/lib/api/generated/openapi-zod';

export interface NamedMember {
	membership_id: string;
	display_name: string;
	is_active?: boolean;
}

/** A leaver who holds no open task: what the Hand over tab's tasks panel reads (a caller who may hand tasks over). */
export function noTasksToHandOver(membershipId: string) {
	return [
		{
			method: 'GET' as const,
			path: '/api/v1/tasks/work-items',
			status: 200,
			body: { items: [], has_more: false }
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

/** Who still reports to a leaver (the Team list's `GET /users?manager=inactive`, its "Manager left" flags): nobody. */
export const NO_LEAVER_REPORTS = {
	method: 'GET' as const,
	path: '/api/v1/users',
	query: { manager: 'inactive' },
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
					is_active: m.is_active ?? true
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
