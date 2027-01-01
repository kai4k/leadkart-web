/**
 * The Roles app: the roles of one status in a list, the search that narrows them by name, the status in the URL,
 * the one create action for a caller who may create, and the role open beside the list.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount, type Snippet } from 'svelte';

const h = vi.hoisted(() => ({
	items: [] as unknown[],
	asked: [] as string[],
	held: [] as string[]
}));

vi.mock('#lib/features/roles/queries.ts', () => ({
	rolesList: (getStatus: () => string) => {
		h.asked.push(getStatus());
		return fakeInfiniteList({
			query: {},
			// the chips read the list's own first page: the active roles are not read twice (RW3-M3)
			meta: { active: 4, inactive: 2 },
			get items() {
				return h.items;
			},
			get state() {
				return h.items.length === 0 ? 'empty' : 'ready';
			},
			error: null,
			isFetching: false,
			isFetchingNextPage: false,
			hasNextPage: false,
			truncated: false
		});
	}
}));
vi.mock('#lib/features/auth/index.ts', async () => {
	const { ACTION } = await import('#lib/features/auth/permissions.ts');
	return {
		ACTION,
		session: { canAny: (...perms: string[]) => perms.some((p) => h.held.includes(p)) }
	};
});
vi.mock('#lib/features/roles/components/RoleDetail.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
const nav = vi.hoisted(() => ({
	page: undefined as unknown as TestPage,
	history: undefined as unknown as FakeHistory
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	nav.page = createReactiveUrlPage(new URL('http://localhost/settings/roles'));
	return { page: nav.page };
});
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goto: (to: string, opts?: { state?: App.PageState; replace?: boolean }) =>
		nav.history.goto(to, opts)
}));
import { createFakeHistory, type FakeHistory, type TestPage } from '../helpers/fake-history.ts';

import { createListSearch } from '#lib/hooks/use-list-search.svelte.ts';
import { ACTION } from '#lib/features/auth/permissions.ts';
import RolesApp from '#lib/features/roles/components/RolesApp.svelte';
import { fakeRole } from '../../support/fake/vitest.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const role = (n: number, over: Record<string, unknown> = {}) =>
	fakeRole(
		{
			id: U(n),
			name: ['Sales Manager', 'Medical Rep', 'Dispatch Executive'][n % 3],
			hierarchy_level: 10 + n,
			permissions: ['crm.leads.read', 'orders.orders.read'],
			...over
		},
		{ include: [] }
	);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let search = createListSearch();

function open(props: { id?: string; nav?: Snippet; scope?: 'own' | 'operator' } = {}, query = '') {
	if (component) unmount(component);
	nav.page.url = new URL(`http://localhost/settings/roles${query}`);
	nav.page.state = {};
	nav.history?.restore();
	nav.history = createFakeHistory(nav.page);
	search = createListSearch();
	component = mount(RolesApp, { target, props: { search, ...props } });
	flushSync();
}

beforeEach(() => {
	h.items = [role(0), role(1, { is_system_default: true }), role(2, { is_active: false })];
	h.asked = [];
	h.held = [];
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const rowTitles = () =>
	[...document.querySelectorAll('[data-slot="list-row"] [data-part="title"]')].map((e) =>
		e.textContent?.trim()
	);

describe('RolesApp', () => {
	it('lists the roles with their level, permissions, kind and status', () => {
		open();
		expect(rowTitles()).toEqual(['Sales Manager', 'Medical Rep', 'Dispatch Executive']);
		const rows = [...document.querySelectorAll('[data-slot="list-row"]')];
		expect(rows[0]!.textContent).toContain('Level 10 · 2 permissions');
		expect(rows[0]!.textContent).toContain('Custom');
		expect(rows[1]!.textContent).toContain('System');
		expect(rows[2]!.textContent).toContain('Inactive');
	});

	it('asks Go for the active roles by default, and for the status the URL names', () => {
		open();
		expect(h.asked.at(-1)).toBe('active');
		open({}, '?status=inactive');
		expect(h.asked.at(-1)).toBe('inactive');
		open({}, '?status=bogus');
		expect(h.asked.at(-1)).toBe('active');
	});

	it('shows the counts Go sent on the status chips', () => {
		open();
		const chips = [
			...document.querySelectorAll('[role="group"][aria-label="Filter roles by status"] button')
		].map((b) => b.textContent?.replace(/\s+/g, ' ').trim());
		expect(chips).toEqual(['All', 'Active 4', 'Inactive 2']);
	});

	it('the search narrows the roles by name', () => {
		open();
		search.value = 'dispatch';
		flushSync();
		expect(rowTitles()).toEqual(['Dispatch Executive']);
		search.value = 'zzz';
		flushSync();
		expect(document.body.textContent).toContain('No role matches');
	});

	it('offers Create role only to a caller who may create one', () => {
		open();
		expect(document.body.textContent).not.toContain('Create role');
		h.held = [...ACTION.roleCreate];
		open();
		expect(document.body.textContent).toContain('Create role');
	});

	it('on its own page it heads the page: "Roles" is the page header, and the frame has no nav pane', () => {
		open();
		expect(document.querySelector('[data-page-heading]')?.textContent).toContain('Roles');
		expect(document.querySelector('[data-region="nav"]')).toBeNull();
	});

	it('as one section of an area (the company scope tree), the area nav is the frame nav pane and no page header repeats the list title', () => {
		open({
			scope: 'operator',
			nav: createRawSnippet(() => ({
				render: () => '<nav aria-label="Tenant sections"><a href="/x">Profile</a></nav>'
			}))
		});
		expect(document.querySelector('[data-region="nav"] nav')?.getAttribute('aria-label')).toBe(
			'Tenant sections'
		);
		expect(document.querySelector('[data-page-heading]')).toBeNull();
		expect(document.querySelector('h1')).toBeNull();
		// the list pane still names the section, once
		const roles = [...document.querySelectorAll('h2')].filter(
			(h) => h.textContent?.trim() === 'Roles'
		);
		expect(roles).toHaveLength(1);
		expect(roles[0]!.closest('[data-region="list"]')).not.toBeNull();
	});

	it('marks the open role', () => {
		open({ id: U(1) });
		expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('Medical Rep');
		expect(document.querySelector('[data-slot="app-frame"]')).not.toBeNull();
	});

	it('a row stays a link; a plain click opens the role as an entry the close can go back over (RW3-I1)', () => {
		open({}, '?status=all');
		const link = document.querySelectorAll<HTMLAnchorElement>('[data-slot="list-row"] a')[1]!;
		const href = link.getAttribute('href');
		expect(href).toContain('?status=all');
		const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
		link.dispatchEvent(click);
		expect(click.defaultPrevented).toBe(true);
		expect(nav.history.calls).toEqual([
			{
				to: href,
				opts: expect.objectContaining({
					replace: false,
					state: { pane: { key: 'role', depth: 1, rooted: true, list: '?status=all' } }
				})
			}
		]);
	});
});
