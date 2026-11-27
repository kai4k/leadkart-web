/**
 * What an open member asks Go for beside their own detail (MemberDetail's Profile tab): the manager's name from one
 * names read, and their reporting-line history. ONE place for every spec that opens a member, so the next read the
 * pane adds is registered here once.
 */
export interface NamedMember {
	membership_id: string;
	display_name: string;
	is_active?: boolean;
}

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
