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

import { createNewParam } from '#lib/hooks/use-new-param.svelte.ts';

describe('createNewParam', () => {
	it('?new=1 opens the create sheet once and leaves the URL', () => {
		goto.mockClear();
		state.page = createReactiveUrlPage(new URL('http://x/leads/all?stage=new&new=1'));
		const root = inRoot(() => createNewParam());
		flushSync();
		expect(root.value.asked).toBe(true);
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto.mock.calls[0]![0]).toBe('/leads/all?stage=new');
		expect(goto.mock.calls[0]![1]).toMatchObject({ replace: true, reset: false });
		// gone from the address: the page reads no ask again
		state.page.url = new URL('http://x/leads/all?stage=new');
		flushSync();
		expect(goto).toHaveBeenCalledTimes(1);
		root.dispose();
	});

	it('a page opened without ?new=1 does not open the sheet', () => {
		goto.mockClear();
		state.page = createReactiveUrlPage(new URL('http://x/leads/all'));
		const root = inRoot(() => createNewParam());
		flushSync();
		expect(root.value.asked).toBe(false);
		expect(goto).not.toHaveBeenCalled();
		root.dispose();
	});
});
