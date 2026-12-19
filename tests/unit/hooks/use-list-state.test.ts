import { describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { createReactiveUrlPage } from '../helpers/reactive-page.svelte.ts';
import { inRoot } from './root.svelte.ts';

const goto = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({
	page: undefined as unknown as { url: URL; state: object; data?: unknown; route?: unknown }
}));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$app/state', () => ({
	get page() {
		return state.page;
	}
}));

import type { ListConfig } from '#lib/components/data/list-config.ts';
import { createListState } from '#lib/hooks/use-list-state.svelte.ts';
import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';

type Url = { stage: string | undefined; handover: string | undefined };
type Page = { owner: string | undefined; phone: string | undefined };
const NEWEST = { value: 'created:desc', label: 'Newest first' } as const;
const NAME = { value: 'name:asc', label: 'Name A to Z' } as const;
const CONTACTED = { value: 'last_contacted:asc', label: 'Contacted longest ago' } as const;

const CONFIG: ListConfig<Url, Page> = {
	key: 'crm.leads',
	fields: [],
	url: {
		stage: { type: 'string', label: 'Stage' },
		handover: { type: 'string', label: 'Handover' }
	},
	accept: {},
	page: {
		owner: { type: 'string', label: 'Owner', member: true },
		phone: { type: 'string', label: 'Phone' }
	},
	// the Unassigned view and a handover link are served by statements that offer newest only (x-view-sorts)
	sort: (view, url) =>
		view === 'unassigned' || url.get('handover')
			? { options: [NEWEST] }
			: { options: [NEWEST, NAME, CONTACTED] }
};

function at(href: string) {
	const page = createReactiveUrlPage(new URL(href));
	state.page = Object.assign(page, {
		data: { capabilities: { person_id: 'p1' } },
		route: { id: '/leads' }
	});
	goto.mockReset();
	goto.mockImplementation((to: string) => {
		state.page.url = new URL(to, 'http://x');
		return Promise.resolve();
	});
}

describe('createListState', () => {
	it('createListState: one scope key over filters, page filters and search, not sort', () => {
		at('http://x/leads/all?stage=new');
		const { value: list, dispose } = inRoot(() => createListState(CONFIG, () => 'all'));
		const keys = [list.scopeKey];
		list.sort.set('name:asc');
		expect(list.scopeKey).toBe(keys[0]);
		list.page!.set('owner', 'm-1');
		keys.push(list.scopeKey);
		list.search.value = 'asha';
		keys.push(list.scopeKey);
		state.page.url = new URL('http://x/leads/all?stage=lost&sort=name:asc');
		keys.push(list.scopeKey);
		expect(new Set(keys).size).toBe(4);
		dispose();
	});

	it('a new sort deep in a list keeps the selection and the open record; a new filter clears the selection (A-M5)', () => {
		at('http://x/leads/all?stage=new');
		state.page.state = { detail: 'l-9' };
		const { value, dispose } = inRoot(() => {
			const list = createListState(CONFIG, () => 'all');
			return { list, selection: createBulkSelection(() => list.scopeKey) };
		});
		const { list, selection } = value;
		flushSync();
		selection.toggle('l-1');
		list.sort.set('name:asc');
		flushSync();
		expect(state.page.url.searchParams.get('sort')).toBe('name:asc');
		expect(goto.mock.calls.at(-1)![1]).toMatchObject({ state: { detail: 'l-9' } });
		expect(selection.isSelected('l-1')).toBe(true);
		state.page.url = new URL('http://x/leads/all?stage=lost&sort=name:asc');
		flushSync();
		expect(selection.isSelected('l-1')).toBe(false);
		dispose();
	});

	it('a URL filter named like the scope parts (page, q) still moves the scope key (A-M13)', () => {
		type Named = { page: string | undefined; q: string | undefined };
		const named: ListConfig<Named, Page> = {
			...CONFIG,
			url: { page: { type: 'string', label: 'Page' }, q: { type: 'string', label: 'Q' } },
			sort: { options: [NEWEST] }
		};
		at('http://x/leads/all?page=a&q=x');
		const { value: list, dispose } = inRoot(() => createListState(named));
		const before = list.scopeKey;
		state.page.url = new URL('http://x/leads/all?page=b&q=x');
		const page = list.scopeKey;
		state.page.url = new URL('http://x/leads/all?page=b&q=y');
		expect(new Set([before, page, list.scopeKey]).size).toBe(3);
		dispose();
	});

	it('createListState: the view narrows the sort options', () => {
		at('http://x/leads/unassigned?sort=name:asc');
		let view = 'unassigned';
		const { value: list, dispose } = inRoot(() => createListState(CONFIG, () => view));
		expect(list.sort.spec.options).toEqual([NEWEST]);
		expect(list.sort.value).toBe('created:desc');
		view = 'all';
		expect(list.sort.spec.options).toHaveLength(3);
		expect(list.sort.value).toBe('name:asc');
		dispose();
	});

	it('createListState: a URL filter narrows the sort options', () => {
		at('http://x/leads/all?handover=b-1&sort=name:asc');
		const { value: list, dispose } = inRoot(() => createListState(CONFIG, () => 'all'));
		expect(list.sort.spec.options).toEqual([NEWEST]);
		expect(list.sort.value).toBe('created:desc');
		dispose();
	});

	it('its snapshot holds opaque keys only and brings search and page filters back', () => {
		at('http://x/leads/all');
		const { value: a, dispose } = inRoot(() => createListState(CONFIG));
		a.search.value = 'Mahesh';
		a.page!.set('owner', 'm-secret');
		const kept = a.snapshot.capture();
		expect(JSON.stringify(kept)).not.toMatch(/Mahesh|m-secret/);
		const { value: b, dispose: d2 } = inRoot(() => createListState(CONFIG));
		b.snapshot.restore(kept);
		expect(b.search.value).toBe('Mahesh');
		expect(b.page!.values.owner).toBe('m-secret');
		dispose();
		d2();
	});

	describe('readBack: the sort Go applied, from a list that has settled', () => {
		const NO_PAGE_CONFIG: ListConfig<Url, Page> = { ...CONFIG, sort: { options: [NEWEST, NAME] } };
		const readBackFrom = (list: { isFetching: boolean; meta?: { sort?: string } } | undefined) => {
			at('http://x/leads/all');
			const { value, dispose } = inRoot(() => {
				const made = createListState(NO_PAGE_CONFIG);
				made.readBack(() => list);
				return made;
			});
			flushSync();
			const shown = value.sort.value;
			dispose();
			return shown;
		};

		it('shows the order Go answered once the read has settled', () => {
			expect(readBackFrom({ isFetching: false, meta: { sort: 'name:asc' } })).toBe('name:asc');
		});

		it('ignores the meta of the last sort while another one is loading', () => {
			expect(readBackFrom({ isFetching: true, meta: { sort: 'name:asc' } })).toBe('created:desc');
		});

		it('ignores a list that is not there', () => {
			expect(readBackFrom(undefined)).toBe('created:desc');
		});
	});
});

describe('clear and prune (the empty state and the bulk selection of a list)', () => {
	it('clear drops the URL filters, the page filters and the typed search', () => {
		at('http://x/leads/all?stage=new');
		const { value: list, dispose } = inRoot(() => createListState(CONFIG, () => 'all'));
		list.page!.set('owner', 'm-1');
		list.search.value = 'asha';
		list.clear();
		expect(state.page.url.searchParams.get('stage')).toBeNull();
		expect(list.page!.values.owner).toBeUndefined();
		expect(list.search.value).toBe('');
		dispose();
	});

	it('a ticked row that left the list is unticked; the others stay ticked', () => {
		const shown = createReactiveUrlPage(new URL('http://x/?ids=a,b'));
		const { value: picked, dispose } = inRoot(() =>
			createBulkSelection(undefined, () =>
				(shown.url.searchParams.get('ids') ?? '').split(',').map((id) => ({ id }))
			)
		);
		picked.toggle('a');
		picked.toggle('b');
		flushSync();
		expect(picked.count).toBe(2);
		shown.url = new URL('http://x/?ids=b,c');
		flushSync();
		expect([...picked.selected]).toEqual(['b']);
		dispose();
	});
});
