/**
 * ScopeSummary: what a role's holders see of leads, quotations, orders and tasks, one line per family, in plain words.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import ScopeSummary from '#lib/features/roles/components/ScopeSummary.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function render(permissions: string[]) {
	component = mount(ScopeSummary, { target: document.body, props: { permissions } });
	flushSync();
}
const line = (label: string) =>
	[...document.querySelectorAll('li')].find((li) => li.textContent?.includes(label))?.textContent;

describe('ScopeSummary', () => {
	it('says how far the role reaches in each family', () => {
		render([
			'crm.leads.read',
			'crm.leads.read_team',
			'orders.orders.read',
			'orders.orders.read_all'
		]);
		expect(line('Leads')).toContain('Own and team');
		expect(line('Orders')).toContain('Whole company');
		expect(line('Quotations')).toContain('No access');
		expect(line('Tasks')).toContain('No access');
	});
	it('is a list a screen reader can walk, named for what it is', () => {
		render([]);
		expect(document.querySelector('ul[aria-label="Records this role reaches"]')).toBeTruthy();
		// four sales families, four people families and the unassigned lead pool
		expect(document.querySelectorAll('li')).toHaveLength(9);
	});
	it('says whether the holders see the unassigned leads (RW3-M9)', () => {
		render(['crm.leads.read']);
		expect(line('Unassigned leads')).toContain('No');
		unmount(component!);
		render(['crm.leads.read', 'crm.leads.read_unassigned']);
		expect(line('Unassigned leads')).toContain('Yes');
	});
	it('a LeadKart platform role holding platform.tenants.view reaches the whole company', () => {
		component = mount(ScopeSummary, {
			target: document.body,
			props: { permissions: ['platform.tenants.view'], platformCompany: true }
		});
		flushSync();
		expect(line('Leads')).toContain('Whole company');
	});
});
