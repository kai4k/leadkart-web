/**
 * Pure transforms — UserDto / RoleDto → render-ready shapes.
 * No async, no DOM, no side effects.
 */
import type { UserDto, RoleDto, CreateUserResponse } from './types';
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
 * Who may be picked as `user`'s manager: Go's `maySetManager` takes an ACTIVE member of the same tenant who is
 * STRICTLY more senior (no lateral or upward link). Offering anyone else is offering a refusal
 * (`manager_not_eligible`). When either rank is unknown the member stays in the list and Go decides. A predicate
 * over the directory search's hits (the manager picker's `keep`), never over a whole roster.
 */
export function isEligibleManager(
	user: UserDto,
	roles: ReadonlyArray<RoleDto>
): (candidate: UserDto) => boolean {
	const own = memberRank(user, roles);
	return (candidate) => {
		if (candidate.membership_id === user.membership_id || candidate.status !== 'active')
			return false;
		const rank = memberRank(candidate, roles);
		return own === null || rank === null || rank < own;
	};
}

/** An owner or a super-admin: LeadKart staff's to act on (an owner also needs `platform.tenants.ownership`). */
export function holdsOwnerRole(user: UserDto, roles: ReadonlyArray<RoleDto>): boolean {
	return roles.some(
		(r) => user.role_ids.includes(r.id) && (r.is_super_admin || r.hierarchy_level <= 0)
	);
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

/** The picker's rows: the value POSTed is the membership id, never the name. */
export function memberSearchOptions(
	members: ReadonlyArray<{ membership_id: string; display_name: string; designation?: string }>
): Array<{ value: string; label: string; description?: string }> {
	return members.map((m) => ({
		value: m.membership_id,
		label: m.display_name,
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
