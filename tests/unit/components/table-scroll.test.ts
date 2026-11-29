/**
 * ui/table: the container scrolls sideways when the table is wider than its pane (an order's lines in a narrow detail
 * pane). A scrolling region must be reachable by keyboard (WCAG 2.1.1, axe `scrollable-region-focusable`): while it
 * scrolls it is a tab stop of its own, named; a table that fits adds no tab stop.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import Table from '#lib/components/ui/table/table.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let overflow = true;

beforeEach(() => {
	overflow = true;
	// jsdom has no layout: a table 600px wide in a 300px box overflows, or does not
	vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() =>
		overflow ? 600 : 300
	);
	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 300);
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	vi.restoreAllMocks();
});

function render(label?: string) {
	component = mount(Table, {
		target,
		props: {
			label,
			children: createRawSnippet(() => ({ render: () => '<tbody><tr><td>1</td></tr></tbody>' }))
		}
	});
	flushSync();
	return target.querySelector<HTMLElement>('[data-slot="table-container"]')!;
}

describe('ui/table container', () => {
	it('scrolling sideways: a named tab stop of its own', () => {
		const box = render('Order lines');
		expect(box.getAttribute('tabindex')).toBe('0');
		expect(box.getAttribute('role')).toBe('region');
		expect(box.getAttribute('aria-label')).toBe('Order lines');
	});

	it('fitting its pane: no extra tab stop', () => {
		overflow = false;
		const box = render('Order lines');
		expect(box.hasAttribute('tabindex')).toBe(false);
		expect(box.hasAttribute('role')).toBe(false);
	});
});
