/**
 * Team (/settings/users) as Go answers it: ONE place for every spec that opens the members list with a member open
 * (Team's own spec, and a fit spec that needs a company page with an open record).
 */
import type { MockFixture } from './mock';
import { fakeUserDto, TEST_TENANT_ID } from './fake-jwt';
import { memberReads, NO_LEAVER_REPORTS } from './member-reads';

export const teamMemberId = (n: number) =>
	`00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const NAMES = [
	['Meera', 'Iyer'],
	['Ravi', 'Sharma'],
	['Kiran', 'Rao'],
	['Anjali', 'Gupta']
] as const;

/** Member n: Meera Iyer at 0, Ravi Sharma at 1, Kiran Rao at 2, Anjali Gupta at 3, then round again. */
export const teamMember = (n: number, over: Record<string, unknown> = {}) =>
	fakeUserDto({
		membership_id: teamMemberId(n),
		person_id: teamMemberId(50 + n),
		tenant_id: TEST_TENANT_ID,
		email: `member${n}@sunrisepharma.in`,
		first_name: NAMES[n % 4]![0],
		last_name: NAMES[n % 4]![1],
		designation: 'Medical Rep',
		department: 'Sales',
		...over
	});

/** A company admin who sees and edits the team. */
export const TEAM_PERMISSIONS = [
	'tenant.admin',
	'identity.users.view',
	'identity.users.update',
	'identity.roles.view'
];
export const TEAM_COUNTS = { active: 3, inactive: 0, left: 1 };

/** What Team reads beside its list on every load. */
export const teamBase: MockFixture[] = [
	{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
	NO_LEAVER_REPORTS
];

/** The list of `users` (Meera first) and everything Meera's detail reads once she is opened. */
export function teamWithMeera(users: ReturnType<typeof teamMember>[]): MockFixture[] {
	const meera = users[0]!;
	return [
		...teamBase,
		{
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: { users, has_more: false, status_counts: TEAM_COUNTS }
		},
		{ method: 'GET', path: `/api/v1/users/${teamMemberId(0)}`, status: 200, body: meera },
		...memberReads(teamMemberId(0)),
		{
			method: 'GET',
			path: '/api/v1/users',
			query: { reports_to: teamMemberId(0) },
			status: 200,
			body: { users: [], has_more: false }
		}
	];
}
