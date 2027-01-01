/**
 * The Team app: the directory Go pages, the rows it shows (status, "Manager left"), the search that narrows the
 * loaded rows, the filters that live in the URL, and what opens beside the list.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount, type Snippet } from 'svelte';

const h = vi.hoisted(() => ({
	items: [] as unknown[],
	stuck: [] as unknown[],
	asked: [] as Array<{ status: string; filters: Record<string, unknown> }>,
	held: [] as string[],
	/** whether the session is an operator's in a company's scope (the scope TeamApp was opened in) */
	inTenantContext: false,
	imports: [] as unknown[],
	/** whether Team reads the past imports now (the query's `enabled`, read when asked) */
	importsEnabled: (): boolean => false
}));

vi.mock('#lib/features/users/queries.ts', () => ({
	membersList: (getParams: () => { status: string; filters: Record<string, unknown> }) => {
		h.asked.push(getParams());
		return fakeInfiniteList({
			query: {},
			// the chips' counts ride the list's first page: there is no counts query (RW3-M3)
			meta: { active: 3, inactive: 1, left: 0 },
			get items() {
				// the page reads the list on every change: the params it asks with are the latest
				h.asked.push(getParams());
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
	},
	leaverReportsQuery: () => ({ data: h.stuck }),
	memberNamesQuery: () => ({ data: new Map() })
}));
vi.mock('#lib/features/imports/index.ts', () => ({
	// the company's past team imports (the Import filter's choices)
	pastImportsList: (kind: () => string, enabled: () => boolean) => {
		h.importsEnabled = () => kind() === 'users' && enabled();
		return { items: h.imports };
	}
}));
vi.mock('#lib/features/roles/index.ts', () => ({
	rolesListQuery: () => ({
		data: { roles: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Sales Manager' }] }
	})
}));
vi.mock('#lib/features/auth/index.ts', async () => {
	const { persona } = await import('../../support/go-personas.ts');
	const { userStatus, USER_STATUS_OPTIONS } = await import('#lib/features/auth/view-models.ts');
	const { ACTION, isBelowAdminTier } = await import('#lib/features/auth/permissions.ts');
	return {
		userStatus,
		USER_STATUS_OPTIONS,
		ACTION,
		isBelowAdminTier,
		session: {
			canAny: (...perms: string[]) => perms.some((p) => h.held.includes(p)),
			get capabilities() {
				return persona({ grants: h.held, isPlatform: h.inTenantContext, rank: 10 });
			},
			get inTenantContext() {
				return h.inTenantContext;
			}
		}
	};
});
vi.mock('#lib/features/users/components/MemberDetail.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/users/components/CreateUserDrawer.svelte', async () => ({
	default: (await import('../stubs/CaptureReturning.svelte')).default
}));
const nav = vi.hoisted(() => ({
	page: undefined as unknown as TestPage,
	history: undefined as unknown as FakeHistory
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	nav.page = createReactiveUrlPage(new URL('http://localhost/settings/users'));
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
import TeamApp from '#lib/features/users/components/TeamApp.svelte';
import { ImportLogEntry } from '#lib/api/generated/contract/imports.ts';
import { fake, fakeMember } from '../../support/fake/vitest.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const member = (n: number, over: Record<string, unknown> = {}) =>
	fakeMember(
		{
			membership_id: U(n),
			email: `member${n}@sunrisepharma.in`,
			first_name: ['Meera', 'Ravi', 'Kiran', 'Anjali'][n % 4],
			last_name: ['Iyer', 'Sharma', 'Rao', 'Gupta'][n % 4],
			status: 'active',
			designation: 'Medical Rep',
			department: 'Sales',
			role_ids: ['11111111-1111-4111-8111-111111111111'],
			...over
		},
		{ include: [] }
	);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let search = createListSearch();

function open(props: { nav?: Snippet; scope?: 'own' | 'operator' } = {}, query = '') {
	if (component) unmount(component);
	nav.page.url = new URL(`http://localhost/settings/users${query}`);
	nav.page.state = {};
	nav.history?.restore();
	nav.history = createFakeHistory(nav.page);
	search = createListSearch();
	h.inTenantContext = props.scope === 'operator';
	component = mount(TeamApp, { target, props: { search, ...props } });
	flushSync();
}

beforeEach(() => {
	h.items = [member(0), member(1, { status: 'left' }), member(2)];
	h.stuck = [];
	h.asked = [];
	h.held = [];
	h.imports = [];
	h.importsEnabled = () => false;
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

describe('TeamApp', () => {
	it('lists the members with their status and roles', () => {
		open();
		expect(rowTitles()).toEqual(['Meera Iyer', 'Ravi Sharma', 'Kiran Rao']);
		const row = document.querySelector('[data-slot="list-row"]')!;
		expect(row.textContent).toContain('Medical Rep · Sales');
		expect(row.textContent).toContain('Sales Manager');
		expect(row.textContent).toContain('Active');
		expect(document.querySelectorAll('[data-slot="list-row"]')[1]!.textContent).toContain('Left');
	});

	it('flags a member whose manager has left, from the answer of manager=left', () => {
		h.stuck = [member(2, { reports_to: U(1) })];
		open();
		const rows = [...document.querySelectorAll('[data-slot="list-row"]')];
		expect(rows[2]!.textContent).toContain('Manager left');
		expect(rows[0]!.textContent).not.toContain('Manager left');
	});

	it('asks Go for the active members by default, and for what the URL names', () => {
		open();
		expect(h.asked.at(-1)).toEqual({
			status: 'active',
			filters: { manager: undefined, role: undefined }
		});
		h.asked = [];
		open({}, '?status=inactive&line=none');
		expect(h.asked.at(-1)).toMatchObject({ status: 'inactive', filters: { manager: 'none' } });
	});

	it('the filters are the shared list toolbar: a role chip names the role, the status has no chip of its own', () => {
		open({}, '?status=inactive&role=11111111-1111-4111-8111-111111111111&line=none');
		const chips = [...document.querySelectorAll('button[aria-label^="Remove"]')].map((b) =>
			b.closest('span')?.textContent?.replace(/\s+/g, ' ').trim()
		);
		expect(chips).toEqual(['Reporting line: No manager', 'Role: Sales Manager']);
		expect(document.body.textContent).not.toContain('11111111-1111-4111-8111-111111111111');
	});

	it('shows the counts Go sent on the status chips', () => {
		open();
		const chips = [
			...document.querySelectorAll('[role="group"][aria-label="Filter members by status"] button')
		].map((b) => b.textContent?.replace(/\s+/g, ' ').trim());
		expect(chips).toEqual(['All', 'Active 3', 'Inactive 1', 'Left 0']);
	});

	it('the search is asked of Go (?q=) from two characters, not applied to the rows loaded', () => {
		open();
		expect(h.asked.at(-1)?.filters.q).toBeUndefined();
		search.value = 'r';
		flushSync();
		expect(h.asked.at(-1)?.filters.q).toBeUndefined();
		search.value = ' rao ';
		flushSync();
		expect(h.asked.at(-1)?.filters.q).toBe('rao');
		// what Go answered is what is shown: the component does not filter it again
		expect(rowTitles()).toHaveLength(h.items.length);
	});

	it('says so when the search found no one', () => {
		h.items = [];
		open();
		search.value = 'zzz';
		flushSync();
		expect(document.body.textContent).toContain('No member matches');
	});

	it('offers Add member only to a caller who may create one', () => {
		open();
		expect(document.body.textContent).not.toContain('Add member');
		h.held = [...ACTION.userCreate];
		open();
		expect(document.body.textContent).toContain('Add member');
	});

	it('"Import team" shows only with the import page\'s permission, and leads to the import page of the scope', () => {
		open();
		const importLink = () =>
			[...document.querySelectorAll('a')].find((a) => a.textContent?.trim() === 'Import team');
		expect(importLink()).toBeUndefined();
		// no import permission: the past imports are never asked for (Go answers 403)
		expect(h.importsEnabled()).toBe(false);

		h.held = ['identity.users.import'];
		open();
		expect(importLink()?.getAttribute('href')).toBe('/(app)/settings/users/import');
		// in a company's scope the import page is the operator's: its platform permission, not the company's
		open({ scope: 'operator' });
		expect(importLink()).toBeUndefined();
		h.held = ['platform.users.create'];
		open({ scope: 'operator' });
		expect(importLink()?.getAttribute('href')).toBe('/(app)/operator/scope/members/import');
	});

	it('reads the past imports only once the filters open or the URL names one: never on every visit', () => {
		h.held = ['identity.users.import'];
		open();
		expect(h.importsEnabled()).toBe(false);
		const toggle = [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Filters'
		)!;
		toggle.click();
		flushSync();
		expect(h.importsEnabled()).toBe(true);

		open({}, `?import=${U(77)}`);
		expect(h.importsEnabled()).toBe(true);
	});

	it('?import=<uuid> sends import_id, and its chip names the file', () => {
		const IMPORT = U(77);
		h.held = ['identity.users.import'];
		h.imports = [fake(ImportLogEntry, { id: IMPORT, file_name: 'north-zone.xlsx' })];
		open({}, `?status=inactive&import=${IMPORT}`);
		expect(h.asked.at(-1)).toMatchObject({ status: 'inactive', filters: { import_id: IMPORT } });
		const chips = [...document.querySelectorAll('button[aria-label^="Remove"]')].map((b) =>
			b.closest('span')?.textContent?.replace(/\s+/g, ' ').trim()
		);
		expect(chips).toHaveLength(1);
		expect(chips[0]).toMatch(/^Import: north-zone\.xlsx · /);

		// a value that is not an import id is no filter
		open({}, '?import=not-an-id');
		expect(h.asked.at(-1)?.filters.import_id).toBeUndefined();
	});

	it('a bogus filter in the URL is a plain list, not a 400', () => {
		open({}, '?status=bogus&role=not-an-id&line=sideways');
		expect(h.asked.at(-1)).toEqual({
			status: 'active',
			filters: { manager: undefined, role: undefined }
		});
	});

	it('opens a member as page state: the row is marked, the URL does not change, and no link carries the id', () => {
		open();
		const before = nav.page.url.href;
		expect(document.querySelector('[data-slot="list-row"] a')).toBeNull();
		document.querySelectorAll<HTMLButtonElement>('[data-slot="list-row"] button')[2]!.click();
		flushSync();
		expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('Kiran Rao');
		expect(document.querySelector('[data-slot="app-frame"]')).not.toBeNull();
		expect(nav.page.url.href).toBe(before);
		expect(document.body.innerHTML).not.toContain(U(2));
	});

	it('an open member is a history entry: Back closes it, Forward opens it again (RW3-I1)', () => {
		open();
		document.querySelectorAll<HTMLButtonElement>('[data-slot="list-row"] button')[2]!.click();
		flushSync();
		expect(nav.history.length).toBe(2);
		nav.history.back();
		flushSync();
		expect(document.querySelector('[aria-current="true"]')).toBeNull();
		nav.history.forward();
		flushSync();
		expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('Kiran Rao');
	});

	it('on its own page it heads the page: "Team" is the page header, and the frame has no nav pane', () => {
		open();
		expect(document.querySelector('[data-page-heading]')?.textContent).toContain('Team');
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
		const team = [...document.querySelectorAll('h2')].filter(
			(h) => h.textContent?.trim() === 'Team'
		);
		expect(team).toHaveLength(1);
		expect(team[0]!.closest('[data-region="list"]')).not.toBeNull();
	});

	it('changing a filter keeps the open member open', () => {
		open();
		document.querySelectorAll<HTMLButtonElement>('[data-slot="list-row"] button')[2]!.click();
		flushSync();
		document
			.querySelector<HTMLButtonElement>(
				'[role="group"][aria-label="Filter members by status"] button:last-child'
			)!
			.click();
		flushSync();
		expect(nav.page.url.search).toContain('status=left');
		expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('Kiran Rao');
	});

	// review N2/N3: Go names no member with `user_already_member`, so the way out of the Add member sheet puts the person
	// in view: the inactive members, searched by the email typed, with no role or reporting-line filter left to hide them
	it('"Find them in Team" lists every member by the typed email, with no other filter left on', () => {
		h.held = [...ACTION.userReactivateAsStaff];
		open({ scope: 'operator' }, '?role=11111111-1111-4111-8111-111111111111&line=none');
		search.value = 'someone else';
		flushSync();
		const returning = (globalThis as { __returning?: (email: string) => void }).__returning;
		expect(returning).toBeTypeOf('function');
		returning!('back@sunrisepharma.in');
		flushSync();
		const url = nav.page.url.searchParams;
		expect(url.get('status')).toBe('all');
		expect(url.get('role')).toBeNull();
		expect(url.get('line')).toBeNull();
		expect(search.value).toBe('back@sunrisepharma.in');
		expect(h.asked.at(-1)).toMatchObject({
			status: 'all',
			filters: { role: undefined, manager: undefined, q: 'back@sunrisepharma.in' }
		});
	});

	it('offers no way out to a caller who may not bring a member back', () => {
		open();
		expect((globalThis as { __returning?: unknown }).__returning).toBeUndefined();
	});
});
