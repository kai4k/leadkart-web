/**
 * The roles list on the shared DataTable: a row opens through a real link in its first cell (never a clickable row).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	roles: [] as unknown[]
}));

vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/settings/roles')) };
});
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goto: vi.fn(() => Promise.resolve())
}));
vi.mock('#lib/features/roles/queries.ts', () => ({
	rolesListQuery: () => ({
		get data() {
			return { roles: h.roles };
		},
		isPending: false,
		isError: false,
		error: null
	})
}));
vi.mock('#lib/features/auth/index.ts', async () => {
	const { ACTION } = await import('#lib/features/auth/permissions.ts');
	return { ACTION, session: { canAny: () => true, can: () => true } };
});
vi.mock('#lib/features/roles/role-permissions.svelte.ts', () => ({
	createRolePermissions: () => ({ create: true, update: true, delete: true })
}));
vi.mock('#lib/features/roles/components/DeleteRoleDialog.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));

import RolesList from '#lib/features/roles/components/RolesList.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
describe('RolesList', () => {
	const role = {
		id: 'role1',
		name: 'Sales Lead',
		permissions: ['crm.leads.view'],
		hierarchy_level: 30,
		is_system_default: false,
		is_super_admin: false
	};
	it('a role opens through a link in its name cell, and its menu is named for the role', () => {
		h.roles = [role];
		component = mount(RolesList, { target, props: { roster: null } });
		flushSync();
		const link = target.querySelector<HTMLAnchorElement>('tbody a')!;
		expect(link.textContent).toContain('Sales Lead');
		expect(link.getAttribute('href')).toContain('settings/roles');
		expect(target.querySelector('button[aria-label="Actions for Sales Lead"]')).not.toBeNull();
	});

	it('no roles: the empty state, not an empty table', () => {
		h.roles = [];
		component = mount(RolesList, { target, props: { roster: null } });
		flushSync();
		expect(target.textContent).toContain('No roles yet');
	});
});
