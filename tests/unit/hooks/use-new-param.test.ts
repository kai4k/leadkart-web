import { describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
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

/** Moves the address only: no navigation, no history entry, scroll and focus kept. */
const SHALLOW = { shallow: true, replace: true, reset: false, state: {} };

import { createNewParam, openCreate } from '#lib/hooks/use-new-param.svelte.ts';

function mount(href: string, may = true) {
	goto.mockClear();
	state.page = createReactiveUrlPage(new URL(href));
	const open = vi.fn();
	const root = inRoot(() => createNewParam(open, () => may));
	flushSync();
	return { open, root };
}

describe('createNewParam', () => {
	it('?new=1 on arrival opens the create once and leaves the URL', () => {
		const { open, root } = mount('http://x/leads/all?stage=new&new=1');
		expect(open).toHaveBeenCalledTimes(1);
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto.mock.calls[0]![0]).toBe('/leads/all?stage=new');
		// the strip is a shallow replace: no navigation, so no page load re-runs
		expect(goto.mock.calls[0]![1]).toEqual(SHALLOW);
		// gone from the address: the page reads no ask again
		state.page.url = new URL('http://x/leads/all?stage=new');
		flushSync();
		expect(open).toHaveBeenCalledTimes(1);
		expect(goto).toHaveBeenCalledTimes(1);
		root.dispose();
	});

	it('a page opened without ?new=1 opens nothing', () => {
		const { open, root } = mount('http://x/leads/all');
		expect(open).not.toHaveBeenCalled();
		expect(goto).not.toHaveBeenCalled();
		root.dispose();
	});

	it('?new=1 reached inside the mounted app (n, or New for this app) opens the create', () => {
		const { open, root } = mount('http://x/leads/hot');
		expect(open).not.toHaveBeenCalled();
		// SvelteKit keeps the page component on a same-route navigation: only the URL changes
		state.page.url = new URL('http://x/leads/all?new=1');
		flushSync();
		expect(open).toHaveBeenCalledTimes(1);
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto.mock.calls[0]![0]).toBe('/leads/all');
		state.page.url = new URL('http://x/leads/all');
		flushSync();
		// a second ask in the same mount opens again
		state.page.url = new URL('http://x/leads/all?new=1');
		flushSync();
		expect(open).toHaveBeenCalledTimes(2);
		root.dispose();
	});

	it('a person the create is not for gets no sheet, and the ask still leaves the URL', () => {
		const { open, root } = mount('http://x/purchase/bills?new=1', false);
		expect(open).not.toHaveBeenCalled();
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto.mock.calls[0]![0]).toBe('/purchase/bills');
		root.dispose();
	});
});

describe('openCreate', () => {
	it('on its own page it is a shallow replace that keeps the filters, never a navigation', () => {
		mount('http://x/leads/all?stage=new');
		openCreate('/leads/all?new=1');
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto).toHaveBeenCalledWith('/leads/all?stage=new&new=1', SHALLOW);
	});

	it('from another page it navigates', () => {
		mount('http://x/leads/hot');
		openCreate('/leads/all?new=1');
		expect(goto.mock.calls).toEqual([['/leads/all?new=1']]);
	});
});
