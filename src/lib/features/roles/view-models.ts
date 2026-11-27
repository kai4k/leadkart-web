import { defineStatusMap } from '#lib/utils/status.ts';
import type { RoleDto, RoleStatus } from './types';

export function isProtectedRole(role: RoleDto): boolean {
	return role.is_super_admin || role.is_system_default;
}

export type RoleKind = 'super_admin' | 'system' | 'custom';

export function roleKindKey(role: RoleDto): RoleKind {
	if (role.is_super_admin) return 'super_admin';
	if (role.is_system_default) return 'system';
	return 'custom';
}

export const roleKind = defineStatusMap<RoleKind>({
	super_admin: { label: 'SuperAdmin', variant: 'warning' },
	system: { label: 'System', variant: 'info' },
	custom: { label: 'Custom', variant: 'neutral' }
});

/**
 * Returns the set of permissions held by `role` from the given
 * catalogue (used for the PermissionTree's checked-state derivation).
 */
export function rolePermissionSet(role: RoleDto): Set<string> {
	return new Set(role.permissions);
}

/** The listing the URL asks for: Go's default (active) unless it names one of the others; a hand-edited value is read as the default. */
export function roleStatusOf(raw: string | undefined): RoleStatus {
	return raw === 'inactive' || raw === 'all' ? raw : 'active';
}

/** One role as the list pane shows it: its name, then its level and how many permissions it grants. */
export function roleRow(role: RoleDto): { id: string; title: string; sub: string } {
	const granted = role.permissions.includes('*')
		? 'all permissions'
		: `${role.permissions.length} ${role.permissions.length === 1 ? 'permission' : 'permissions'}`;
	// Go leaves `member_count` out when the caller may not see the people (no `identity.users.view`); 0 is a real answer.
	const held =
		role.member_count === undefined
			? ''
			: ` · ${role.member_count} ${role.member_count === 1 ? 'person' : 'people'}`;
	return {
		id: role.id,
		title: role.name,
		sub: `Level ${role.hierarchy_level} · ${granted}${held}`
	};
}

/** The list's search box narrows by name, whatever the case. */
export function matchesRoleSearch(role: RoleDto, text: string): boolean {
	return role.name.toLowerCase().includes(text.toLowerCase());
}

/** Go reads 100 bytes of a role name; the box stops there. */
export const ROLE_SEARCH_MAX = 100;

export interface RoleHoldersMessage {
	/** An en.json key (ICU: plural on `count`, and on `more` for the names). */
	key: 'reasonConfirm.deactivateRole.holders' | 'reasonConfirm.deactivateRole.holdersNamed';
	values: { count: number; names?: string; more?: number };
}

/**
 * The detail under a refused role delete (409 `role_in_use`): how many people hold the role and the first
 * names Go sent (up to 5), as an i18n key and its values. `null` when Go sent no count, so the dialog says
 * nothing it was not told.
 */
export function roleHoldersMessage(
	holders: number | undefined,
	names: readonly string[]
): RoleHoldersMessage | null {
	if (holders === undefined || holders <= 0) return null;
	if (names.length === 0)
		return { key: 'reasonConfirm.deactivateRole.holders', values: { count: holders } };
	return {
		key: 'reasonConfirm.deactivateRole.holdersNamed',
		values: { count: holders, names: names.join(', '), more: Math.max(0, holders - names.length) }
	};
}
