import { describe, expect, it } from 'vitest';
import {
	createUserOutcome,
	userRoleBadges,
	managerLabel,
	canRevokeRole,
	isEligibleManager,
	mayRecover,
	reactivateRefusal,
	memberActions,
	type MemberActionMay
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

// Go: MayReturnMember = MayReturnMembersIn (the caller may reactivate in this company at all), then from inside the
// company MayManageCredentials (staff_authority_required for an owner or a super-admin, insufficient_rank unless
// strictly above), as staff MayReactivate (MayActOn: a super-admin member only by a super user, insufficient_rank;
// an owner needs platform.tenants.ownership, ownership_authority_required). Null: nothing in the way the web can see.
describe('reactivateRefusal (the code Go would answer a reactivation of this leaver with)', () => {
	const roles: RoleDto[] = [
		{ ...role, id: 'owner', hierarchy_level: 0, is_super_admin: false },
		{ ...role, id: 'super', hierarchy_level: 1, is_super_admin: true },
		{ ...role, id: 'admin', hierarchy_level: 5, is_super_admin: false },
		{ ...role, id: 'user', hierarchy_level: 50, is_super_admin: false }
	];
	const who = (role_ids: string[]): UserDto => ({ ...u, role_ids });
	const own = { scope: 'own' as const, callerRank: 5, ownership: false, superUser: false };
	const staff = { scope: 'operator' as const, callerRank: 99, ownership: false, superUser: false };

	it('from inside the company: never an owner or a super-admin, and only strictly below the caller', () => {
		expect(reactivateRefusal(who(['owner']), roles, own)).toBe('staff_authority_required');
		expect(reactivateRefusal(who(['super']), roles, own)).toBe('staff_authority_required');
		expect(reactivateRefusal(who(['admin']), roles, own)).toBe('insufficient_rank');
		expect(reactivateRefusal(who(['user']), roles, own)).toBeNull();
		expect(reactivateRefusal(who(['not-loaded']), roles, own)).toBeNull();
	});

	it('as staff: an owner needs platform.tenants.ownership, rank does not matter', () => {
		expect(reactivateRefusal(who(['owner']), roles, staff)).toBe('ownership_authority_required');
		expect(reactivateRefusal(who(['owner']), roles, { ...staff, ownership: true })).toBeNull();
		expect(reactivateRefusal(who(['admin']), roles, staff)).toBeNull();
	});

	it('as staff: a super-admin member only by a super user; platform.tenants.ownership does not lift it', () => {
		expect(reactivateRefusal(who(['super']), roles, { ...staff, ownership: true })).toBe(
			'insufficient_rank'
		);
		expect(reactivateRefusal(who(['owner', 'super']), roles, { ...staff, ownership: true })).toBe(
			'insufficient_rank'
		);
		expect(reactivateRefusal(who(['super']), roles, { ...staff, superUser: true })).toBeNull();
		expect(
			reactivateRefusal(who(['owner', 'super']), roles, { ...staff, superUser: true })
		).toBeNull();
	});
});

describe("isEligibleManager (Go's maySetManager: still with the company, strictly more senior)", () => {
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
		member('gone', ['admin'], { status: 'left' }),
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

	it('a switched-off member is offered (ADR 0079); one who has left is not', () => {
		const off = member('off', ['admin'], { status: 'inactive' });
		expect(isEligibleManager(roster[2]!, roles)(off)).toBe(true);
		expect(isEligibleManager(roster[2]!, roles)(roster[4]!)).toBe(false);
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

describe('memberActions: the footer per state', () => {
	const all: MemberActionMay = {
		switchOff: true,
		markAsLeft: true,
		activate: true,
		reactivate: true,
		handOver: true,
		moveReports: true
	};
	const none: MemberActionMay = {
		switchOff: false,
		markAsLeft: false,
		activate: false,
		reactivate: false,
		handOver: false,
		moveReports: false
	};
	const as = (status: UserDto['status']) => ({ ...u, status }) as UserDto;
	const keys = (user: UserDto, may: MemberActionMay, scope: 'own' | 'operator' = 'own') =>
		memberActions(user, may, scope).map((a) => a.key);

	it('an active member: Switch off, Mark as left', () => {
		expect(keys(as('active'), all)).toEqual(['switch-off', 'mark-as-left']);
	});
	it('an inactive member: Activate (primary), Mark as left', () => {
		const list = memberActions(as('inactive'), all, 'own');
		expect(list.map((a) => a.key)).toEqual(['activate', 'mark-as-left']);
		expect(list[0]).toMatchObject({ label: 'Activate', variant: 'primary' });
	});
	it('a left member: Reactivate (primary), Hand over work, Move reports', () => {
		const list = memberActions(as('left'), all, 'own');
		expect(list.map((a) => a.key)).toEqual(['reactivate', 'hand-over', 'move-reports']);
		expect(list[0]).toMatchObject({ label: 'Reactivate', variant: 'primary' });
	});
	it('no permission: nothing', () => {
		for (const s of ['active', 'inactive', 'left'] as const) expect(keys(as(s), none)).toEqual([]);
	});
	it('each action needs its own permission', () => {
		expect(keys(as('active'), { ...none, markAsLeft: true })).toEqual(['mark-as-left']);
		expect(keys(as('active'), { ...none, switchOff: true })).toEqual(['switch-off']);
		expect(keys(as('left'), { ...none, moveReports: true })).toEqual(['move-reports']);
	});
	it('an operator inside a company is not offered the hand-over', () => {
		expect(keys(as('left'), all, 'operator')).toEqual(['reactivate', 'move-reports']);
	});
});
