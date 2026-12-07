/**
 * Pure transforms — UserDto / RoleDto → render-ready shapes.
 * No async, no DOM, no side effects.
 */
import type { UserDto, RoleDto, CreateUserResponse } from './types';
import type { SearchMembersResponseDto } from './schemas';
import { displayName } from '#lib/utils/person-name.ts';

export function userRoleBadges(
	user: UserDto,
	catalogue: ReadonlyArray<RoleDto>
): Array<{ id: string; name: string }> {
	return user.role_ids.map((id) => {
		const found = catalogue.find((r) => r.id === id);
		return { id, name: found?.name ?? id };
	});
}

export function managerLabel(user: UserDto, roster: ReadonlyArray<UserDto>): string | null {
	if (!user.reports_to) return null;
	const mgr = roster.find((u) => u.membership_id === user.reports_to);
	return mgr ? displayName(mgr) : user.reports_to;
}

/**
 * A member's seniority as Go ranks it (`authority.RankOf`): the LOWEST level among their roles, lower = more senior.
 * `null` = not known here (a role missing from the list, or a level-0 role, which Go counts as the owner's only on
 * the Company Owner system role): an unknown rank never excludes anyone. No role at all is the least senior rank.
 */
function memberRank(user: UserDto, roles: ReadonlyArray<RoleDto>): number | null {
	let best = Number.POSITIVE_INFINITY;
	for (const id of user.role_ids) {
		const role = roles.find((r) => r.id === id);
		if (!role || role.hierarchy_level <= 0) return null;
		best = Math.min(best, role.hierarchy_level);
	}
	return best;
}

/**
 * Who may be picked as `user`'s manager: Go's `maySetManager` takes a member still with the company (active or
 * switched off, ADR 0079; never one who has left) who is STRICTLY more senior (no lateral or upward link). Offering anyone else is offering a refusal
 * (`manager_not_eligible`). When either rank is unknown the member stays in the list and Go decides. A predicate
 * over the directory search's hits (the manager picker's `keep`), never over a whole roster.
 */
export function isEligibleManager(
	user: UserDto,
	roles: ReadonlyArray<RoleDto>
): (candidate: UserDto) => boolean {
	const own = memberRank(user, roles);
	return (candidate) => {
		if (candidate.membership_id === user.membership_id || candidate.status === 'left') return false;
		const rank = memberRank(candidate, roles);
		return own === null || rank === null || rank < own;
	};
}

function holdsRole(
	user: UserDto,
	roles: ReadonlyArray<RoleDto>,
	test: (role: RoleDto) => boolean
): boolean {
	return roles.some((r) => user.role_ids.includes(r.id) && test(r));
}

/** An owner or a super-admin: nobody inside the company is above them, so their sign-in is LeadKart staff's. */
function holdsOwnerRole(user: UserDto, roles: ReadonlyArray<RoleDto>): boolean {
	return holdsRole(user, roles, (r) => r.is_super_admin || r.hierarchy_level <= 0);
}

/** Go's refusal of a reactivation, by its code (the copy table words it). */
export type ReactivateRefusal =
	'staff_authority_required' | 'insufficient_rank' | 'ownership_authority_required';

/**
 * The code Go would answer a reactivation of leaver `user` with, or null when nothing the web can see is in the way
 * (Go stays the authority: a person active in another company, for one). For a caller who may reactivate in this
 * company at all (`mayReactivateIn`), Go `MayReturnMember`:
 * - from inside the company (`MayManageCredentials`): never an owner or a super-admin (`staff_authority_required`),
 *   and only a member the caller strictly outranks (`insufficient_rank`; an unknown rank stays offered);
 * - as LeadKart staff (`MayReactivate`): a super-admin member only by a super user, whatever platform permission is
 *   held (`insufficient_rank`); an owner also needs `platform.tenants.ownership` (`ownership_authority_required`);
 *   rank does not apply.
 */
export function reactivateRefusal(
	user: UserDto,
	roles: ReadonlyArray<RoleDto>,
	caller: {
		scope: 'own' | 'operator';
		callerRank: number;
		ownership: boolean;
		superUser: boolean;
	}
): ReactivateRefusal | null {
	if (caller.scope === 'own') {
		if (holdsOwnerRole(user, roles)) return 'staff_authority_required';
		return mayRecover(user, roles, caller.callerRank) ? null : 'insufficient_rank';
	}
	if (caller.superUser) return null;
	if (holdsRole(user, roles, (r) => r.is_super_admin)) return 'insufficient_rank';
	if (holdsOwnerRole(user, roles) && !caller.ownership) return 'ownership_authority_required';
	return null;
}

/**
 * May the caller be offered a credential action (change email, reset password) on `user`? Go refuses an owner's and a
 * super-admin's (LeadKart staff's to act on) and any member the caller does not STRICTLY outrank (`staff_authority_required`,
 * `insufficient_rank`). An unknown rank (a role missing from the list) stays offered and Go decides, as in
 * `isEligibleManager`.
 */
export function mayRecover(
	user: UserDto,
	roles: ReadonlyArray<RoleDto>,
	callerRank: number
): boolean {
	if (holdsOwnerRole(user, roles)) return false;
	const rank = memberRank(user, roles);
	return rank === null || callerRank < rank;
}

/** The picker's rows: the value POSTed is the membership id, never the name; a switched-off member says so. */
export function memberSearchOptions(
	members: ReadonlyArray<{
		membership_id: string;
		display_name: string;
		designation?: string;
		status: SearchMembersResponseDto['members'][number]['status'];
	}>
): Array<{ value: string; label: string; description?: string }> {
	return members.map((m) => ({
		value: m.membership_id,
		label: m.status === 'inactive' ? `${m.display_name} · Inactive` : m.display_name,
		description: m.designation
	}));
}

export function canRevokeRole(role: RoleDto): boolean {
	return !role.is_super_admin;
}

/**
 * What the "Member added" panel can say about a create. Go answers with the member (the caller can read it),
 * `{ id }` (it cannot: the id stands as the membership id and nothing is claimed about the identity), or 204
 * (nothing at all). `personExisted: null` is "not told".
 */
export function createUserOutcome(resp: CreateUserResponse | null): {
	membershipId: string | null;
	personExisted: boolean | null;
} {
	if (resp === null) return { membershipId: null, personExisted: null };
	if ('person_existed' in resp)
		return { membershipId: resp.membership_id, personExisted: resp.person_existed };
	return { membershipId: resp.id, personExisted: null };
}

/** What the caller may do to a member, each already decided (permission, and Go-rule offer) by the pane. */
export interface MemberActionMay {
	switchOff: boolean;
	markAsLeft: boolean;
	activate: boolean;
	reactivate: boolean;
	handOver: boolean;
	moveReports: boolean;
}

export type MemberActionKey =
	'switch-off' | 'activate' | 'mark-as-left' | 'reactivate' | 'hand-over' | 'move-reports';

export interface MemberAction {
	key: MemberActionKey;
	label: string;
	variant: 'primary' | 'secondary' | 'ghost';
}

const MEMBER_ACTION: Record<MemberActionKey, Omit<MemberAction, 'key'>> = {
	'switch-off': { label: 'Switch off', variant: 'ghost' },
	activate: { label: 'Activate', variant: 'primary' },
	'mark-as-left': { label: 'Mark as left', variant: 'ghost' },
	reactivate: { label: 'Reactivate', variant: 'primary' },
	'hand-over': { label: 'Hand over work', variant: 'secondary' },
	'move-reports': { label: 'Move reports', variant: 'secondary' }
};

/**
 * The member pane's footer per state (ADR 0079): Active switches off or leaves; Inactive is activated or leaves; Left is
 * reactivated, its work handed over (a company's own admin only: an operator's writes outside the identity tree are
 * Go's 403) and its reports moved. Each action needs its own permission; none held is an empty list.
 */
export function memberActions(
	user: UserDto,
	may: MemberActionMay,
	scope: 'own' | 'operator'
): MemberAction[] {
	const keys: MemberActionKey[] = [];
	if (user.status === 'active') {
		if (may.switchOff) keys.push('switch-off');
		if (may.markAsLeft) keys.push('mark-as-left');
	} else if (user.status === 'inactive') {
		if (may.activate) keys.push('activate');
		if (may.markAsLeft) keys.push('mark-as-left');
	} else {
		if (may.reactivate) keys.push('reactivate');
		if (may.handOver && scope === 'own') keys.push('hand-over');
		if (may.moveReports) keys.push('move-reports');
	}
	return keys.map((key) => ({ key, ...MEMBER_ACTION[key] }));
}
