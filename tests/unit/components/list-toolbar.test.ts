/**
 * ListToolbar (RW2-M21): the one toolbar of an app's list pane (Leads, Orders, Stock): the search box, a "Filters"
 * toggle that says whether it is open, the filter bar (plus any filter of the page's own), and the chips of what is
 * on, including chips of page state (a filter kept out of the URL), each removable, all cleared together.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import ListToolbar from '#lib/components/data/ListToolbar.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

const clearAll = vi.fn();
const clearValue = vi.fn();
function urlFilters(chips: Array<{ key: string; label: string; value: string }> = []) {
	return {
		schema: { stage: { type: 'string', label: 'Stage' } },
		filters: {},
		activeChips: chips,
		hasActive: chips.length > 0,
		setFilter: vi.fn(),
		setMany: vi.fn(),
		clearFilter: vi.fn(),
		clearAll,
		clearValue
	};
}

function render(props: Record<string, unknown> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ListToolbar, {
		target,
		props: {
			search: { value: '', onSearch: () => {}, label: 'Search leads by name' },
			fields: [
				{
					key: 'stage',
					label: 'Stage',
					type: 'select',
					options: [{ value: 'new', label: 'New' }]
				}
			],
			urlFilters: urlFilters() as never,
			...props
		}
	});
	flushSync();
}
const button = (re: RegExp) =>
	[...target.querySelectorAll('button')].find((b) => re.test(b.textContent?.trim() ?? ''));

describe('ListToolbar', () => {
	it('names the search box', () => {
		render();
		expect(target.querySelector('input[aria-label="Search leads by name"]')).not.toBeNull();
	});

	it('"Filters" says whether the filters are open and opens them, with the page\'s own filter', () => {
		render({
			extraFilters: createRawSnippet(() => ({ render: () => '<p class="owner">Owner field</p>' }))
		});
		const toggle = button(/^Filters$/)!;
		expect(toggle.getAttribute('aria-expanded')).toBe('false');
		expect(target.querySelector('.owner')).toBeNull();
		toggle.click();
		flushSync();
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
		expect(target.textContent).toContain('Stage');
		expect(target.querySelector('.owner')).not.toBeNull();
	});

	it('a chip of page state is shown by name and removed on its own', () => {
		const onRemove = vi.fn();
		render({ chips: [{ key: 'owner', label: 'Owner', value: 'Asha Rao', onRemove }] });
		expect(target.textContent).toContain('Owner:');
		expect(target.textContent).toContain('Asha Rao');
		target.querySelector<HTMLButtonElement>('button[aria-label*="Asha Rao"]')!.click();
		expect(onRemove).toHaveBeenCalledOnce();
	});

	it('"Clear all" clears the URL filters and the page-state chips together', () => {
		const onRemove = vi.fn();
		render({
			urlFilters: urlFilters([{ key: 'stage', label: 'Stage', value: 'new' }]) as never,
			chips: [{ key: 'owner', label: 'Owner', value: 'Asha Rao', onRemove }]
		});
		button(/clear all/i)!.click();
		expect(clearAll).toHaveBeenCalledOnce();
		expect(onRemove).toHaveBeenCalledOnce();
	});

	it("carries the page's own actions beside the toggle", () => {
		render({
			actions: createRawSnippet(() => ({ render: () => '<button>One customer</button>' }))
		});
		expect(button(/One customer/)).toBeDefined();
	});
});
