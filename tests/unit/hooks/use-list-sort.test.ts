import { describe, expect, it, vi } from 'vitest';
import { createReactiveUrlPage } from '../helpers/reactive-page.svelte.ts';
import { inRoot } from './root.svelte.ts';

const goto = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({ page: undefined as unknown as { url: URL; state: object } }));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$app/state', () => ({
	get page() {
		return state.page;
	}
}));

import {
	createListSort,
	readListSort,
	type ListSortSpec
} from '#lib/hooks/use-list-sort.svelte.ts';

const SPEC: ListSortSpec = {
	options: [
		{ value: 'created:desc', label: 'Newest first' },
		{ value: 'created:asc', label: 'Oldest first' },
		{ value: 'name:asc', label: 'Name A to Z' }
	]
};

function at(href: string) {
	state.page = createReactiveUrlPage(new URL(href));
	goto.mockReset();
	goto.mockImplementation((to: string) => {
		state.page.url = new URL(to, 'http://x');
		return Promise.resolve();
	});
}

describe('createListSort', () => {
	it('createListSort reads the URL and refuses an unoffered value', () => {
		at('http://x/leads/all?sort=name:asc');
		const { value: sort, dispose } = inRoot(() => createListSort(SPEC));
		expect(sort.value).toBe('name:asc');
		expect(sort.label).toBe('Name A to Z');
		state.page.url = new URL('http://x/leads/all?sort=phone:asc');
		expect(sort.value).toBe('created:desc');
		expect(sort.label).toBe('Newest first');
		state.page.url = new URL('http://x/leads/all');
		expect(sort.value).toBe('created:desc');
		dispose();
	});

	it('the spec default wins over the first option', () => {
		const spec = { ...SPEC, default: 'name:asc' };
		expect(readListSort(spec, new URLSearchParams())).toBe('name:asc');
		expect(readListSort(spec, new URLSearchParams('sort=created:asc'))).toBe('created:asc');
		expect(readListSort(spec, new URLSearchParams('sort=created'))).toBe('name:asc');
	});

	it('createListSort writes the URL in one replace navigation and drops the default', () => {
		at('http://x/leads/all?stage=new');
		const { value: sort, dispose } = inRoot(() => createListSort(SPEC));
		sort.set('name:asc');
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto.mock.calls[0]![0]).toBe('/leads/all?stage=new&sort=name%3Aasc');
		expect(goto.mock.calls[0]![1]).toMatchObject({ replace: true, reset: false });
		expect(sort.value).toBe('name:asc');
		sort.set('created:desc');
		expect(goto).toHaveBeenCalledTimes(2);
		expect(goto.mock.calls[1]![0]).toBe('/leads/all?stage=new');
		// the same value again is no navigation
		sort.set('created:desc');
		expect(goto).toHaveBeenCalledTimes(2);
		// a value not offered is never written
		sort.set('phone:asc');
		expect(goto).toHaveBeenCalledTimes(2);
		dispose();
	});

	it('createListSort: a new sort is a new list key (the selection it keeps: use-list-state.test.ts)', () => {
		at('http://x/leads/all?stage=new');
		const { value: sort, dispose } = inRoot(() => createListSort(SPEC));
		const params = () => ({ stage: 'new', sort: sort.value });
		const before = JSON.stringify(['leads', params()]);
		sort.set('name:asc');
		expect(JSON.stringify(['leads', params()])).not.toBe(before);
		dispose();
	});

	it('createListSort shows the sort Go applied', () => {
		at('http://x/leads/all?sort=name:asc');
		const { value: sort, dispose } = inRoot(() => createListSort(SPEC));
		sort.applied('name:asc');
		expect(goto).not.toHaveBeenCalled();
		sort.applied(undefined);
		expect(goto).not.toHaveBeenCalled();
		sort.applied('created:asc');
		expect(sort.value).toBe('created:asc');
		expect(sort.label).toBe('Oldest first');
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto.mock.calls[0]![0]).toBe('/leads/all');
		// a sort the person picks afterwards is theirs again
		sort.set('name:asc');
		expect(sort.value).toBe('name:asc');
		dispose();
	});

	it('a sort Go applied does not outlive Back: an entry holding its own sort shows that sort (A-M4)', () => {
		at('http://x/leads/all?sort=name:asc');
		const { value: sort, dispose } = inRoot(() => createListSort(SPEC));
		sort.applied('created:asc');
		expect(sort.value).toBe('created:asc');
		// Back to the entry that held sort=name:asc
		state.page.url = new URL('http://x/leads/all?sort=name:asc');
		expect(sort.value).toBe('name:asc');
		dispose();
	});

	it('a spec that is a function narrows the options as it changes', () => {
		at('http://x/leads/unassigned?sort=name:asc');
		let narrow = false;
		const { value: sort, dispose } = inRoot(() =>
			createListSort(() => (narrow ? { options: [SPEC.options[0]!] } : SPEC))
		);
		expect(sort.value).toBe('name:asc');
		narrow = true;
		expect(sort.spec.options).toHaveLength(1);
		expect(sort.value).toBe('created:desc');
		dispose();
	});
});
