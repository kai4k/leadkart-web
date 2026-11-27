import { describe, expect, it } from 'vitest';
import {
	memberRow,
	memberSearchText,
	teamListParams
} from '#lib/features/users/view-models-team.ts';
import type { RoleDto, UserDto } from '#lib/features/users/types.ts';

const ROLE = '11111111-1111-4111-8111-111111111111';
const MANAGER = '22222222-2222-4222-8222-222222222222';

const member = (over: Partial<UserDto> = {}): UserDto =>
	({
		membership_id: '33333333-3333-4333-8333-333333333333',
		person_id: '44444444-4444-4444-8444-444444444444',
		tenant_id: '55555555-5555-4555-8555-555555555555',
		email: 'meera.iyer@sunrisepharma.in',
		first_name: 'Meera',
		last_name: 'Iyer',
		status: 'active',
		designation: 'Area Sales Manager',
		department: 'Sales',
		role_ids: [ROLE],
		...over
	}) as UserDto;

const roles = [{ id: ROLE, name: 'Sales Manager' }] as RoleDto[];

describe('teamListParams', () => {
	it('lists the active members when the URL asks nothing', () => {
		expect(teamListParams({})).toEqual({
			status: 'active',
			filters: { manager: undefined, role: undefined }
		});
	});

	it('reads the status, the reporting line and the role Go accepts', () => {
		expect(teamListParams({ status: 'inactive', line: 'inactive', role: ROLE })).toEqual({
			status: 'inactive',
			filters: { manager: 'inactive', role: ROLE }
		});
	});

	it('reads a value Go would refuse as absent, never as a 400', () => {
		const read = teamListParams({ status: 'bogus', line: 'sideways', role: 'not-an-id' });
		expect(read.status).toBe('active');
		expect(read.filters).toEqual({ manager: undefined, role: undefined });
	});

	it('never reads a member or person identifier from the URL (rule 10)', () => {
		const url = { reports_to: MANAGER, member: MANAGER } as Record<string, string>;
		expect(teamListParams(url)).toEqual({
			status: 'active',
			filters: { manager: undefined, role: undefined }
		});
	});
});

describe('memberSearchText: the search Go runs (GET /users?q=, C3-2)', () => {
	it('sends the trimmed text from two characters, never less (Go: search_query_too_short)', () => {
		expect(memberSearchText('  meera ')).toBe('meera');
		expect(memberSearchText('me')).toBe('me');
		expect(memberSearchText('m')).toBeUndefined();
		expect(memberSearchText('   ')).toBeUndefined();
	});

	it('stops at 100 characters (Go: search_query_too_long)', () => {
		expect(memberSearchText('a'.repeat(150))).toBe('a'.repeat(100));
	});
});

describe('memberRow', () => {
	it('names the member, the work line and the roles', () => {
		expect(memberRow(member(), roles)).toEqual({
			id: '33333333-3333-4333-8333-333333333333',
			title: 'Meera Iyer',
			sub: 'Area Sales Manager · Sales',
			roles: 'Sales Manager'
		});
	});

	it('falls back to the email when no work line is known', () => {
		const row = memberRow(member({ designation: undefined, department: undefined }), roles);
		expect(row.sub).toBe('meera.iyer@sunrisepharma.in');
	});

	it('never shows a role id the catalogue does not know', () => {
		expect(memberRow(member({ role_ids: [MANAGER] }), roles).roles).toBe('');
	});
});
