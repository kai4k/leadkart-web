/**
 * PermissionList: the permissions a role grants, as text, for a caller who may not change the role. Grouped by
 * module like the grid, with each scope tier beside its name; nothing to operate, so no checkboxes.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import PermissionList from '#lib/features/roles/components/PermissionList.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function render(permissions: string[]) {
	component = mount(PermissionList, { target: document.body, props: { permissions } });
	flushSync();
}

describe('PermissionList', () => {
	it('lists only what the role grants, grouped, as text with the tier; no checkboxes', () => {
		render(['crm.leads.read', 'crm.leads.read_team']);
		expect(document.querySelectorAll('section')).toHaveLength(1);
		expect(document.querySelector('section h3')?.textContent).toBe('crm');
		const rows = [...document.querySelectorAll('li')].map((li) => li.textContent);
		expect(rows).toHaveLength(2);
		expect(rows[0]).toContain('crm.leads.read');
		expect(rows[1]).toContain('crm.leads.read_team');
		expect(rows[1]).toContain('Own and team');
		expect(document.querySelector('[role="checkbox"]')).toBeNull();
	});
	it('says so when the role grants nothing', () => {
		render([]);
		expect(document.body.textContent).toContain('This role grants no permissions.');
	});
});
