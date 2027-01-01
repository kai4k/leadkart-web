/**
 * ListPane: an app's list pane. Its header (title, action, toolbar) stays put above the rows, and the rows scroll in
 * a region of their own. A sticky header inside the scroller covered the row that scrolled under it: a row brought
 * into view (keyboard focus, a click on a lower row) landed beneath the header and took no click (WCAG 2.4.11
 * Focus Not Obscured; tenant-roles-management e2e, "header intercepts pointer events").
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import ListPane from '#lib/components/data/ListPane.svelte';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

function render() {
	target = document.body.appendChild(document.createElement('div'));
	const list = fakeInfiniteList({
		items: [{ id: 'a' }, { id: 'b' }],
		state: 'ready',
		hasNextPage: false,
		isFetchingNextPage: false,
		truncated: false,
		query: { error: null, refetch: () => {} }
	});
	component = mount(ListPane, {
		target,
		props: {
			list,
			app: 'team',
			title: 'Team',
			noun: 'members',
			empty: { title: 'None', description: 'No one.' },
			rowKey: (r: unknown) => (r as { id: string }).id,
			row: createRawSnippet(() => ({ render: () => '<span class="row">row</span>' })),
			testId: 'team-list'
		}
	});
	flushSync();
}

describe('ListPane', () => {
	it('keeps its header out of the rows’ scroller, so no row ever scrolls under it', () => {
		render();
		const pane = target.querySelector<HTMLElement>('[data-testid="team-list"]')!;
		const header = pane.querySelector<HTMLElement>('header')!;
		const rows = pane.querySelector<HTMLElement>('[data-part="rows"]')!;
		expect(header.className).not.toMatch(/\bsticky\b/);
		expect(rows.className).toMatch(/\boverflow-y-auto\b/);
		expect(rows.contains(pane.querySelector('.row'))).toBe(true);
		expect(rows.contains(header)).toBe(false);
	});
});
