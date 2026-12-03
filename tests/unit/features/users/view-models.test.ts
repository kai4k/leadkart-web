import { describe, expect, it } from 'vitest';
import {
	createUserOutcome,
	userRoleBadges,
	managerLabel,
	canRevokeRole,
	isEligibleManager,
	mayRecover
} from '#lib/features/users/view-models.ts';
import type { UserDto, RoleDto } from '#lib/features/users/types.ts';
import { fakeMember, fakeRole } from '../../../support/fake/vitest.ts';

// the short ids ('m1', 'r1') are what the assertions read: not held to Go's UUIDs
const u: UserDto = fakeMember(
	{ membership_id: 'm1', first_name: 'Ada', last_name: 'L', status: 'active', role_ids: ['r1'] },
	{ include: [], lenient: true }
) as UserDto;

const role: RoleDto = fakeRole(
	{ id: 'r1', name: 'SalesExecutive', hierarchy_level: 3 },
	{ lenient: true }
);

describe('userRoleBadges', () => {
	it('maps role_ids to role names', () => {
		expect(userRoleBadges(u, [role])).toEqual([{ id: 'r1', name: 'SalesExecutive' }]);
	});
	it('shows id when role not in catalogue', () => {
		expect(userRoleBadges(u, [])).toEqual([{ id: 'r1', name: 'r1' }]);
	});
});

describe('managerLabel', () => {
	it('null when no manager', () => {
		expect(managerLabel(u, [])).toBeNull();
	});
	it('returns name when manager in roster', () => {
		const mgr: UserDto = { ...u, membership_id: 'm2', first_name: 'Bob', last_name: 'M' };
		const subordinate: UserDto = { ...u, reports_to: 'm2' };
		expect(managerLabel(subordinate, [mgr])).toBe('Bob M');
	});
});

describe('mayRecover (what Go requires of a credential action on a member)', () => {
	const roles: RoleDto[] = [
		{ ...role, id: 'owner', hierarchy_level: 0, is_super_admin: false },
		{ ...role, id: 'super', hierarchy_level: 1, is_super_admin: true },
		{ ...role, id: 'admin', hierarchy_level: 5, is_super_admin: false },
		{ ...role, id: 'user', hierarchy_level: 50, is_super_admin: false }
	];
	const who = (role_ids: string[]): UserDto => ({ ...u, role_ids });

	it('never for an owner or a super-admin, whatever the caller outranks', () => {
		expect(mayRecover(who(['owner']), roles, 0)).toBe(false);
		expect(mayRecover(who(['super']), roles, 0)).toBe(false);
		expect(mayRecover(who(['user', 'super']), roles, 2)).toBe(false);
	});

	it('only for a member the caller strictly outranks (a lower level number)', () => {
		expect(mayRecover(who(['user']), roles, 5)).toBe(true);
		expect(mayRecover(who(['admin']), roles, 5)).toBe(false); // a peer
		expect(mayRecover(who(['admin']), roles, 10)).toBe(false); // above the caller
		expect(mayRecover(who(['user', 'admin']), roles, 5)).toBe(false); // the most senior role is the rank
	});

	it('an unknown rank (a role missing from the list) stays offered: Go decides', () => {
		expect(mayRecover(who(['not-loaded']), roles, 5)).toBe(true);
	});
});

describe("isEligibleManager (Go's maySetManager: active, strictly more senior)", () => {
	const level = (id: string, hierarchy_level: number): RoleDto => ({
		...role,
		id,
		hierarchy_level
	});
	const roles = [level('owner', 0), level('admin', 5), level('lead', 25), level('user', 50)];
	const member = (id: string, role_ids: string[], over: Partial<UserDto> = {}): UserDto => ({
		...u,
		membership_id: id,
		role_ids,
		...over
	});
	const roster = [
		member('admin', ['admin']),
		member('lead', ['lead']),
		member('user', ['user']),
		member('peer', ['user']),
		member('gone', ['admin'], { status: 'inactive' }),
		member('none', []),
		member('boss', ['owner'])
	];
	// a predicate over the directory's hits (the picker's `keep`), never a whole roster
	const ids = (who: UserDto) =>
		roster.filter(isEligibleManager(who, roles)).map((m) => m.membership_id);

	it('offers only active members with a lower level number, never the member', () => {
		expect(ids(roster[2]!)).toEqual(['admin', 'lead', 'boss']);
		expect(ids(roster[1]!)).toEqual(['admin', 'boss']);
	});

	it('the most senior of several roles is the rank', () => {
		expect(ids(member('x', ['user', 'lead']))).toEqual(['admin', 'boss']);
	});

	it('a member with no role is the least senior: everyone with a role qualifies, another role-less member does not', () => {
		expect(ids(roster[5]!)).toEqual(['admin', 'lead', 'user', 'peer', 'boss']);
	});

	it('an unknown rank (a role missing from the list) excludes nobody: Go decides', () => {
		expect(ids(member('x', ['not-loaded']))).toEqual([
			'admin',
			'lead',
			'user',
			'peer',
			'none',
			'boss'
		]);
		expect(roster.filter(isEligibleManager(roster[2]!, [])).map((m) => m.membership_id)).toEqual([
			'admin',
			'lead',
			'peer',
			'none',
			'boss'
		]);
	});
});

describe('canRevokeRole', () => {
	it('false for super-admin role', () => {
		expect(canRevokeRole({ ...role, is_super_admin: true })).toBe(false);
	});
	it('true for normal role', () => {
		expect(canRevokeRole(role)).toBe(true);
	});
});

describe('createUserOutcome: what the "Member added" panel can say', () => {
	it('the member DTO: the membership id and whether the identity existed', () => {
		expect(createUserOutcome({ ...u, membership_id: 'm1', person_existed: true })).toEqual({
			membershipId: 'm1',
			personExisted: true
		});
	});
	it('{ id } (the caller cannot read the member): the id stands as the membership id; nothing is claimed about the identity', () => {
		expect(createUserOutcome({ id: 'm1' })).toEqual({ membershipId: 'm1', personExisted: null });
	});
	it('204: nothing to show, and nothing claimed', () => {
		expect(createUserOutcome(null)).toEqual({ membershipId: null, personExisted: null });
	});
});
