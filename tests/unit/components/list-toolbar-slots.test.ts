/** ListToolbar, the one toolbar of every list (W3 lists plan 2 Task 4): no Filters without fields, its slots, the layout switch. */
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

const slot = (testId: string) =>
	createRawSnippet(() => ({ render: () => `<span data-testid="${testId}">${testId}</span>` }));
const urlFilters = {
	filters: {},
	schema: { stage: { type: 'string', label: 'Stage' } },
	activeChips: [],
	hasActive: false,
	setFilter: vi.fn(),
	setMany: vi.fn(),
	clearFilter: vi.fn(),
	clearAll: vi.fn(),
	clearValue: vi.fn()
};

function render(props: Record<string, unknown>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ListToolbar, { target, props: props as never });
	flushSync();
}
const buttons = () => [...target.querySelectorAll('button')].map((b) => b.textContent?.trim());

describe('ListToolbar', () => {
	it('a list with search and fields: the search box, Filters, and the page chips row', () => {
		const onRemove = vi.fn();
		render({
			search: { value: '', onSearch: vi.fn(), label: 'Search leads' },
			fields: [
				{ key: 'stage', label: 'Stage', type: 'select', options: [{ value: 'new', label: 'New' }] }
			],
			urlFilters,
			chips: [{ key: 'owner', label: 'Owner', value: 'Asha Rao', onRemove }]
		});
		expect(target.querySelector('input[type="search"], [role="searchbox"], input')).not.toBeNull();
		expect(buttons()).toContain('Filters');
		expect(target.textContent).toContain('Asha Rao');
	});

	it('a list with no filter fields shows no Filters toggle', () => {
		render({ search: { value: '', onSearch: vi.fn(), label: 'Search roles' } });
		expect(buttons()).not.toContain('Filters');
	});

	it('renders the views, status and export slots', () => {
		render({ views: slot('views'), status: slot('status'), export: slot('export') });
		for (const id of ['views', 'status', 'export'])
			expect(target.querySelector(`[data-testid="${id}"]`)).not.toBeNull();
	});

	it('the layout switch is the ui toggle group: says which layout is on and sets the other', () => {
		const set = vi.fn();
		render({ layout: { value: 'list', set } });
		const group = target.querySelector('[data-slot="toggle-group"][aria-label="Layout"]')!;
		expect(group).not.toBeNull();
		const [list, register] = [
			...group.querySelectorAll<HTMLElement>('[data-slot="toggle-group-item"]')
		];
		expect(list!.getAttribute('data-state')).toBe('on');
		expect(register!.getAttribute('data-state')).toBe('off');
		register!.click();
		expect(set).toHaveBeenCalledWith('register');
	});

	it('the layout switch is one tab stop; the arrow keys move between the layouts; the on one stays on', () => {
		const set = vi.fn();
		render({ layout: { value: 'list', set } });
		const group = target.querySelector('[data-slot="toggle-group"]')!;
		const [list, register] = [
			...group.querySelectorAll<HTMLElement>('[data-slot="toggle-group-item"]')
		];
		expect(list!.tabIndex).toBe(0);
		expect(register!.tabIndex).toBe(-1);
		list!.focus();
		list!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
		expect(document.activeElement).toBe(register);
		list!.click();
		expect(set).not.toHaveBeenCalled();
		flushSync();
		expect(list!.getAttribute('data-state')).toBe('on');
	});
});
