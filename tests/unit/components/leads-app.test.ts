/**
 * The Leads app's list (RW2-I5, RW2-I6, RW2-M23): the owner filter is page state, never `?assignee=` in the URL; it
 * is offered only to who may assign (the member search is Go's `crm.leads.assign` read) and only in a view without
 * its own owner; a view the person may not read sends no list request.
 */
import type { InfiniteListState } from '#lib/hooks/use-infinite-list.svelte.ts';
import { type ComponentProps, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	held: new Set<string>(),
	asked: [] as Array<Record<string, unknown>>,
	enabledFn: (() => true) as () => boolean
}));

vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => h.held.has(x)),
		can: (x: string) => h.held.has(x),
		principal: { membershipId: 'me' }
	}
}));
vi.mock('#lib/features/saved-views/index.ts', async () => ({
	SavedViewsMenu: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/leads/queries.ts', () => ({
	leadsList: (getParams: () => Record<string, unknown>, enabled: () => boolean = () => true) => {
		h.enabledFn = enabled;
		return fakeInfiniteList({
			query: { error: null, refetch: () => {} },
			items: [],
			// the page reads the list on every render: the params it would ask with are the latest
			get state(): InfiniteListState {
				h.asked.push(getParams());
				return 'empty';
			},
			isFetchingNextPage: false,
			hasNextPage: false,
			truncated: false
		});
	},
	createLeadMutation: () => ({
		isPending: false,
		mutateAsync: () => Promise.resolve({}),
		reset: () => {}
	}),
	updateLeadMutation: () => ({
		isPending: false,
		mutateAsync: () => Promise.resolve({}),
		reset: () => {}
	})
}));
vi.mock('#lib/features/users/index.ts', () => ({
	nameMemberFilters: () => {},
	memberNamesQuery: () => ({ data: new Map() }),
	attributionName: (_m: Map<string, unknown>, id: string) => id,
	createMemberPicker: () => ({
		options: [],
		loading: false,
		failed: false,
		emptyState: '',
		setQuery: () => {}
	})
}));
vi.mock('#lib/features/leads/components/LeadDetail.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
// the route's params filled in, as SvelteKit's `resolve` does (the section nav keys its links by href)
vi.mock('$app/paths', async () => ({
	resolve: (await import('../helpers/kit-resolve.ts')).fillRoute
}));
const nav = vi.hoisted(() => ({ page: undefined as unknown as { url: URL } }));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	nav.page = createReactiveUrlPage(new URL('http://localhost/leads/all'));
	return { page: nav.page };
});

import LeadsApp from '#lib/features/leads/components/LeadsApp.svelte';
import { LEADS_LIST } from '#lib/features/leads/list-config.ts';
import MemberFieldStub from '../stubs/MemberFieldStub.svelte';
import { createListState } from '#lib/hooks/use-list-state.svelte.ts';
import { P } from '#lib/features/auth/permissions.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.held = new Set([P.crmLeadsRead]);
	h.asked = [];
	nav.page.url = new URL('http://localhost/leads/all');
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

function render(view: ComponentProps<typeof LeadsApp>['view']) {
	component = mount(LeadsApp, {
		target,
		props: {
			view,
			listState: createListState(LEADS_LIST, () => view),
			memberField: MemberFieldStub
		}
	});
	flushSync();
}
function openFilters() {
	[...target.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Filters')!.click();
	flushSync();
}
const hasOwnerField = () =>
	[...target.querySelectorAll('label')].some((l) => l.textContent?.trim() === 'Owner');

describe('the owner filter', () => {
	it('is not offered to a reader who may not assign (the member search would be a 403)', () => {
		render('all');
		openFilters();
		expect(hasOwnerField()).toBe(false);
	});

	it('is offered to who may assign in All leads, and not in My leads or Unassigned', () => {
		h.held.add(P.crmLeadsAssign);
		h.held.add(P.crmLeadsReadUnassigned);
		render('all');
		openFilters();
		expect(hasOwnerField()).toBe(true);
		unmount(component!);
		render('mine');
		openFilters();
		expect(hasOwnerField()).toBe(false);
		unmount(component!);
		render('unassigned');
		openFilters();
		expect(hasOwnerField()).toBe(false);
	});

	it('a member id in the URL (an old link) is not read as the owner', () => {
		h.held.add(P.crmLeadsAssign);
		nav.page.url = new URL(
			'http://localhost/leads/all?assignee=00000000-0000-4000-8000-000000000004'
		);
		render('all');
		expect(h.asked.at(-1)).not.toHaveProperty('assignee');
		expect(target.textContent).not.toContain('000000000004');
	});
});

describe('the name search (free text stays out of the URL)', () => {
	const box = () => target.querySelector<HTMLInputElement>('input[type="search"]')!;

	it('asks Go by the name typed, and the address bar never holds it', () => {
		render('all');
		box().value = 'Mahesh';
		box().dispatchEvent(new Event('input', { bubbles: true }));
		box().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		flushSync();
		expect(h.asked.at(-1)).toMatchObject({ name: 'Mahesh' });
		expect(nav.page.url.search).toBe('');
	});

	it('a typed phone asks Go by phone, not by name; the digits stay out of the URL', () => {
		render('all');
		box().value = '98765 43210';
		box().dispatchEvent(new Event('input', { bubbles: true }));
		box().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		flushSync();
		expect(h.asked.at(-1)).toMatchObject({ phone: '98765 43210' });
		expect(h.asked.at(-1)).not.toHaveProperty('name');
		expect(nav.page.url.search).toBe('');
		expect(nav.page.url.href).not.toContain('98765');
	});

	it('three digits search nothing and the box says to type four', () => {
		render('all');
		box().value = '987';
		box().dispatchEvent(new Event('input', { bubbles: true }));
		box().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		flushSync();
		expect(h.asked.at(-1)).not.toHaveProperty('phone');
		expect(h.asked.at(-1)).not.toHaveProperty('name');
		expect(target.textContent).toContain('Type at least 4 digits');
	});

	it('a name in the URL (an old link) is not read as the search', () => {
		nav.page.url = new URL('http://localhost/leads/all?q=Mahesh');
		render('all');
		expect(h.asked.at(-1)).not.toHaveProperty('name');
		expect(box().value).toBe('');
	});
});

describe('the book handover dialog', () => {
	const BOOK = '00000000-0000-4000-8000-0000000000b1';

	it('is asked for once the page is idle on a book, and not on a plain list', () => {
		const idle = vi.fn();
		vi.stubGlobal('requestIdleCallback', idle);
		vi.stubGlobal('cancelIdleCallback', vi.fn());
		render('all');
		expect(idle).not.toHaveBeenCalled();
		unmount(component!);
		nav.page.url = new URL(`http://localhost/leads/all?handover=${BOOK}`);
		render('all');
		expect(idle).toHaveBeenCalledTimes(1);
		// unmount while the stubs hold: the pending idle preload is cancelled on teardown
		unmount(component!);
		component = undefined;
		vi.unstubAllGlobals();
	});
});

describe('a view the person may not read', () => {
	it('sends no list request (RW2-M23)', () => {
		render('unassigned');
		expect(target.textContent).toContain("This view isn't available");
		expect(h.enabledFn()).toBe(false);
	});

	it('a view they may read does', () => {
		render('all');
		expect(h.enabledFn()).toBe(true);
	});
});
