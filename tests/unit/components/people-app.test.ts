/**
 * The People app (LeadKart staff): people are found by a search (Go has no "list everyone" route), the rows say
 * who they are, a search that timed out never claims nobody matches, and the person opens beside the list.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	items: [] as unknown[],
	partial: false,
	cut: false,
	asked: [] as string[],
	perms: [] as string[]
}));

vi.mock('#lib/features/operator/people/queries.ts', () => ({
	personsList: (getQuery: () => string) =>
		fakeInfiniteList({
			get query() {
				const last = { items: h.items, has_more: false, partial: h.partial, meta: { cut: h.cut } };
				return { data: { pages: [last] } };
			},
			get items() {
				h.asked.push(getQuery());
				return getQuery().length >= 2 ? h.items : [];
			},
			get state() {
				return getQuery().length >= 2 && h.items.length > 0 ? 'ready' : 'empty';
			},
			error: null,
			isFetching: false,
			isFetchingNextPage: false,
			hasNextPage: false,
			truncated: false
		})
}));
// the app's views come from nav.ts by the caller's capabilities: `h.perms` are the permissions the caller holds
vi.mock('#lib/features/auth/index.ts', async () => ({
	P: (await import('#lib/features/auth/permissions.ts')).P,
	session: {
		can: () => false,
		get capabilities() {
			return h.perms.length > 0 ? { effective_permissions: h.perms, is_super_user: false } : null;
		}
	}
}));
vi.mock('#lib/features/operator/people/components/PersonDetail.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
const nav = vi.hoisted(() => ({
	page: undefined as unknown as TestPage,
	history: undefined as unknown as FakeHistory
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	nav.page = createReactiveUrlPage(new URL('http://localhost/operator/persons'));
	return { page: nav.page };
});
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goto: (to: string, opts?: { state?: App.PageState; replace?: boolean }) =>
		nav.history.goto(to, opts)
}));

import { createFakeHistory, type FakeHistory, type TestPage } from '../helpers/fake-history.ts';
import { createListSearch } from '#lib/hooks/use-list-search.svelte.ts';
import { paneEntryState } from '#lib/hooks/use-pane-selection.svelte.ts';
import PeopleApp from '#lib/features/operator/people/components/PeopleApp.svelte';
import { fakeSearchPersonHit } from '../../support/fake/vitest.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const hit = (n: number) =>
	fakeSearchPersonHit({
		id: U(n),
		email: `person${n}@sunrisepharma.in`,
		first_name: ['Meera', 'Ravi', 'Kiran'][n % 3],
		last_name: ['Iyer', 'Sharma', 'Rao'][n % 3]
	});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let search = createListSearch();

function open(_props: Record<string, never> = {}, typed = '') {
	if (component) unmount(component);
	nav.history?.restore();
	nav.history = createFakeHistory(nav.page);
	search = createListSearch();
	search.value = typed;
	component = mount(PeopleApp, { target, props: { search } });
	flushSync();
}

beforeEach(() => {
	h.items = [hit(0), hit(1), hit(2)];
	h.partial = false;
	h.asked = [];
	h.perms = [];
	nav.page.state = {};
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

describe('PeopleApp views (SectionNav, from nav.ts)', () => {
	const views = () =>
		[...document.querySelectorAll('nav[aria-label="People views"] a')].map((a) => ({
			text: a.textContent?.trim(),
			href: a.getAttribute('href')
		}));

	it('links to the staff queue only for a caller who may decide sign-ins (platform.users.manage)', async () => {
		const { P } = await import('#lib/features/auth/permissions.ts');
		h.perms = [P.platformUsersView];
		open();
		expect(views()).toEqual([]); // a single view needs no nav
		h.perms = [P.platformUsersView, P.platformUsersManage];
		open();
		expect(views().map((v) => v.text)).toEqual(['People', 'Email changes']);
		expect(views()[1]!.href).toBe('/operator/email-change-requests');
	});
});

describe('PeopleApp', () => {
	it('says more people matched only when Go says so, not because the list is full', () => {
		const note = 'A search lists at most 20 people';
		h.items = Array.from({ length: 20 }, (_, i) => hit(i));
		h.cut = false;
		open({}, 'person');
		expect(document.body.textContent).not.toContain(note);
		h.cut = true;
		open({}, 'person');
		expect(document.body.textContent).toContain(note);
	});

	it('asks nothing until there is a search: it says to search', () => {
		open();
		expect(rowTitles()).toEqual([]);
		expect(document.body.textContent).toContain('Search for a person');
	});

	it('lists the people found, named, with their email', () => {
		open({}, 'sunrise');
		expect(rowTitles()).toEqual(['Meera Iyer', 'Ravi Sharma', 'Kiran Rao']);
		expect(document.querySelector('[data-slot="list-row"]')?.textContent).toContain(
			'person0@sunrisepharma.in'
		);
	});

	it('a person opens as page state: the row is marked, the URL does not change, no link carries the id', () => {
		open({}, 'sunrise');
		const before = nav.page.url.href;
		expect(document.querySelector('[data-slot="list-row"] a')).toBeNull();
		document.querySelectorAll<HTMLButtonElement>('[data-slot="list-row"] button')[1]!.click();
		flushSync();
		expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('Ravi Sharma');
		expect(nav.page.url.href).toBe(before);
		expect(document.body.innerHTML).not.toContain(U(1));
	});

	it('opens the person the command palette named as history state, the URL unchanged', () => {
		const before = nav.page.url.href;
		nav.page.state = paneEntryState('person', U(1));
		open({}, 'sunrise');
		expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('Ravi Sharma');
		expect(nav.page.url.href).toBe(before);
		expect(before).not.toContain(U(1));
	});

	it('a picked person is a history entry: Back closes them, Forward opens them again (RW3-I1)', () => {
		open({}, 'sunrise');
		document.querySelectorAll<HTMLButtonElement>('[data-slot="list-row"] button')[1]!.click();
		flushSync();
		expect(nav.history.length).toBe(2);
		nav.history.back();
		flushSync();
		expect(document.querySelector('[aria-current="true"]')).toBeNull();
		nav.history.forward();
		flushSync();
		expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('Ravi Sharma');
	});

	it('the palette and a row share one mechanism: a palette person then a row is still one entry', () => {
		nav.page.state = paneEntryState('person', U(1));
		open({}, 'sunrise');
		document.querySelectorAll<HTMLButtonElement>('[data-slot="list-row"] button')[2]!.click();
		flushSync();
		expect(nav.history.length).toBe(1);
		expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('Kiran Rao');
	});

	it('a search that found no one says so; one that timed out never does', () => {
		h.items = [];
		open({}, 'zzz');
		expect(document.body.textContent).toContain('No one matches');
		h.partial = true;
		open({}, 'zzz');
		expect(document.body.textContent).not.toContain('No one matches');
		expect(document.body.textContent).toContain('The search took too long');
	});

	it('a search that timed out warns above the people it did find', () => {
		h.partial = true;
		open({}, 'sunrise');
		expect(rowTitles()).toHaveLength(3);
		expect(document.body.textContent).toContain('The search took too long');
	});
});
