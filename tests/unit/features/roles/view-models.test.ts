import { beforeAll, describe, expect, it } from 'vitest';
import { _, addMessages, init } from 'svelte-i18n';
import { get } from 'svelte/store';
import en from '#lib/i18n/locales/en.json';
import {
	isProtectedRole,
	roleKind,
	roleKindKey,
	rolePermissionSet,
	roleRow,
	matchesRoleSearch,
	roleHoldersMessage
} from '#lib/features/roles/view-models.ts';
import type { RoleDto } from '#lib/features/roles/types.ts';
import { fakeRole } from '../../../support/fake/vitest.ts';

// the short ids ('r1') are what the assertions read: not held to Go's UUIDs
const base: RoleDto = fakeRole(
	{
		id: 'r1',
		name: 'SalesExecutive',
		hierarchy_level: 3,
		permissions: ['identity.users.view', 'identity.roles.view'],
		member_count: undefined // absent unless a test says how many people hold the role
	},
	{ lenient: true }
);

const systemRole: RoleDto = { ...base, id: 'r2', name: 'Admin', is_system_default: true };
const superAdminRole: RoleDto = fakeRole(
	{ ...base, id: 'r3', name: 'SuperAdmin', is_super_admin: true, is_system_default: true },
	{ lenient: true, include: [] }
);

describe('isProtectedRole', () => {
	it('returns false for a custom role', () => {
		expect(isProtectedRole(base)).toBe(false);
	});

	it('returns true for a system-default role', () => {
		expect(isProtectedRole(systemRole)).toBe(true);
	});

	it('returns true for a super-admin role', () => {
		expect(isProtectedRole(superAdminRole)).toBe(true);
	});
});

const kindBadge = (role: Parameters<typeof roleKindKey>[0]) => roleKind(roleKindKey(role));

describe('roleKind', () => {
	it('custom role → neutral variant with "Custom" label', () => {
		const result = kindBadge(base);
		expect(result.variant).toBe('neutral');
		expect(result.label).toBe('Custom');
	});

	it('system-default role → info variant with "System" label', () => {
		const result = kindBadge(systemRole);
		expect(result.variant).toBe('info');
		expect(result.label).toBe('System');
	});

	it('super-admin role → warning variant with "SuperAdmin" label', () => {
		const result = kindBadge(superAdminRole);
		expect(result.variant).toBe('warning');
		expect(result.label).toBe('SuperAdmin');
	});
});

describe('rolePermissionSet', () => {
	it('returns a Set from the role permissions array', () => {
		const set = rolePermissionSet(base);
		expect(set).toBeInstanceOf(Set);
		expect(set.has('identity.users.view')).toBe(true);
		expect(set.has('identity.roles.view')).toBe(true);
	});

	it('returns an empty Set when role has no permissions', () => {
		const noPerms: RoleDto = { ...base, permissions: [] };
		const set = rolePermissionSet(noPerms);
		expect(set.size).toBe(0);
	});

	it('set size matches permissions array length', () => {
		const set = rolePermissionSet(base);
		expect(set.size).toBe(base.permissions.length);
	});
});

describe('roleRow: one role as the list shows it', () => {
	it('names the role, its level and how many permissions it grants', () => {
		expect(roleRow(base)).toEqual({
			id: 'r1',
			title: 'SalesExecutive',
			sub: 'Level 3 · 2 permissions'
		});
	});
	it('adds how many people hold the role when Go says (C4-1); 0 is an answer, absent is not', () => {
		expect(roleRow({ ...base, member_count: 12 }).sub).toBe('Level 3 · 2 permissions · 12 people');
		expect(roleRow({ ...base, member_count: 1 }).sub).toBe('Level 3 · 2 permissions · 1 person');
		expect(roleRow({ ...base, member_count: 0 }).sub).toBe('Level 3 · 2 permissions · 0 people');
		expect(roleRow(base).sub).toBe('Level 3 · 2 permissions');
	});
	it('says "1 permission" in the singular and "all permissions" for the super admin', () => {
		expect(roleRow({ ...base, permissions: ['crm.leads.read'] }).sub).toBe(
			'Level 3 · 1 permission'
		);
		expect(roleRow({ ...superAdminRole, permissions: ['*'] }).sub).toBe(
			'Level 3 · all permissions'
		);
	});
});

describe('matchesRoleSearch', () => {
	it('matches the name, in any case, anywhere in it', () => {
		expect(matchesRoleSearch(base, 'sales')).toBe(true);
		expect(matchesRoleSearch(base, 'EXEC')).toBe(true);
		expect(matchesRoleSearch(base, 'dispatch')).toBe(false);
	});
});

describe('roleHoldersMessage (409 role_in_use)', () => {
	beforeAll(async () => {
		addMessages('en', en);
		await init({ fallbackLocale: 'en', initialLocale: 'en' });
	});
	const say = (holders: number | undefined, names: string[]): string | null => {
		const m = roleHoldersMessage(holders, names);
		return m === null ? null : get(_)(m.key, { values: m.values });
	};

	it('says nothing when Go sent no count', () => {
		expect(roleHoldersMessage(undefined, ['A'])).toBeNull();
		expect(roleHoldersMessage(0, [])).toBeNull();
	});
	it('one person', () => {
		expect(say(1, ['Asha'])).toBe('1 person holds this role: Asha.');
	});
	it('names without a rest', () => {
		expect(say(2, ['Asha', 'Ravi'])).toBe('2 people hold this role: Asha, Ravi.');
	});
	it('up to 5 names and the rest as a count', () => {
		expect(say(8, ['A', 'B', 'C', 'D', 'E'])).toBe(
			'8 people hold this role: A, B, C, D, E and 3 more.'
		);
	});
	it('a count without names', () => {
		expect(say(3, [])).toBe('3 people hold this role.');
		expect(say(1, [])).toBe('1 person holds this role.');
	});
});
