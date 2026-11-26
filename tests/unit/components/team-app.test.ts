/**
 * The Team app: the directory Go pages, the rows it shows (status, "Manager left"), the search that narrows the
 * loaded rows, the filters that live in the URL, and what opens beside the list.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	items: [] as unknown[],
	stuck: [] as unknown[],
	asked: [] as Array<{ status: string; filters: Record<string, unknown> }>,
	held: [] as string[]
}));

vi.mock('#lib/features/users/queries.ts', () => ({
	membersList: (getParams: () => { status: string; filters: Record<string, unknown> }) => {
		h.asked.push(getParams());
		return {
			query: {},
			sentinelRef: null,
			rootRef: null,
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
		};
	},
	userStatusCountsQuery: () => ({ data: { active: 3, inactive: 1 } }),
	leaverReportsQuery: () => ({ data: h.stuck }),
	memberNamesQuery: () => ({ data: new Map() })
}));
vi.mock('#lib/features/roles/index.ts', () => ({
	rolesListQuery: () => ({
		data: { roles: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Sales Manager' }] }
	})
}));
vi.mock('#lib/features/auth/index.ts', async () => {
	const { userStatus } = await import('#lib/features/auth/view-models.ts');
	const { ACTION } = await import('#lib/features/auth/permissions.ts');
	return {
		userStatus,
		ACTION,
		session: { canAny: (...perms: string[]) => perms.some((p) => h.held.includes(p)) }
	};
});
vi.mock('#lib/features/users/components/MemberDetail.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/users/components/CreateUserDrawer.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
const nav = vi.hoisted(() => ({ page: undefined as unknown as { url: URL } }));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	nav.page = createReactiveUrlPage(new URL('http://localhost/settings/users'));
	return { page: nav.page };
});
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goto: vi.fn((to: string) => {
		nav.page.url = new URL(to, 'http://localhost');
		return Promise.resolve();
	})
}));

import { createListSearch } from '#lib/hooks/use-list-search.svelte.ts';
import { ACTION } from '#lib/features/auth/permissions.ts';
import TeamApp from '#lib/features/users/components/TeamApp.svelte';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const member = (n: number, over: Record<string, unknown> = {}) => ({
	membership_id: U(n),
	person_id: U(100 + n),
	tenant_id: U(900),
	email: `member${n}@sunrisepharma.in`,
	first_name: ['Meera', 'Ravi', 'Kiran', 'Anjali'][n % 4],
	last_name: ['Iyer', 'Sharma', 'Rao', 'Gupta'][n % 4],
	status: 'active',
	designation: 'Medical Rep',
	department: 'Sales',
	role_ids: ['11111111-1111-4111-8111-111111111111'],
	...over
});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let search = createListSearch();

function open(props: { id?: string } = {}, query = '') {
	if (component) unmount(component);
	nav.page.url = new URL(`http://localhost/settings/users${query}`);
	search = createListSearch();
	component = mount(TeamApp, { target, props: { search, ...props } });
	flushSync();
}

beforeEach(() => {
	h.items = [member(0), member(1, { status: 'inactive' }), member(2)];
	h.stuck = [];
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

describe('TeamApp', () => {
	it('lists the members with their status and roles', () => {
		open();
		expect(rowTitles()).toEqual(['Meera Iyer', 'Ravi Sharma', 'Kiran Rao']);
		const row = document.querySelector('[data-slot="list-row"]')!;
		expect(row.textContent).toContain('Medical Rep · Sales');
		expect(row.textContent).toContain('Sales Manager');
		expect(row.textContent).toContain('Active');
		expect(document.querySelectorAll('[data-slot="list-row"]')[1]!.textContent).toContain(
			'Inactive'
		);
	});

	it('flags a member whose manager has left, from the answer of manager=inactive', () => {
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
			filters: { reports_to: undefined, manager: undefined, role: undefined }
		});
		h.asked = [];
		open({}, '?status=inactive&line=none');
		expect(h.asked.at(-1)).toMatchObject({ status: 'inactive', filters: { manager: 'none' } });
	});

	it('shows the counts Go sent on the status chips', () => {
		open();
		const chips = [
			...document.querySelectorAll('[role="group"][aria-label="Filter members by status"] button')
		].map((b) => b.textContent?.replace(/\s+/g, ' ').trim());
		expect(chips).toEqual(['All', 'Active 3', 'Inactive 1']);
	});

	it('the search narrows the rows by name, email, designation and department', () => {
		open();
		search.value = 'rao';
		flushSync();
		expect(rowTitles()).toEqual(['Kiran Rao']);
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

	it('names the member whose reports are listed, never shows their id', () => {
		open({}, `?reports_to=${U(1)}`);
		expect(h.asked.at(-1)).toMatchObject({ status: 'all', filters: { reports_to: U(1) } });
		expect(document.body.textContent).toContain('Reports to Unknown member');
		expect(document.body.textContent).not.toContain(U(1));
	});

	it('a bogus filter in the URL is a plain list, not a 400', () => {
		open({}, '?status=bogus&role=not-an-id&line=sideways');
		expect(h.asked.at(-1)).toEqual({
			status: 'active',
			filters: { reports_to: undefined, manager: undefined, role: undefined }
		});
	});

	it('marks the open member and keeps the pane count of the frame', () => {
		open({ id: U(2) });
		const current = document.querySelector('[aria-current="true"]');
		expect(current?.textContent).toContain('Kiran Rao');
		expect(document.querySelector('[data-slot="app-frame"]')).not.toBeNull();
	});
});
