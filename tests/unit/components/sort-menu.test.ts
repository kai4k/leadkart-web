import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import SortMenu from '#lib/components/data/SortMenu.svelte';
import type { ListSort } from '#lib/hooks/use-list-sort.svelte.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { shown, until } from '../helpers/wait.ts';

function fakeSort(): ListSort & { set: ReturnType<typeof vi.fn> } {
	const s = reactiveProps({ value: 'created:desc' });
	const spec = {
		options: [
			{ value: 'created:desc', label: 'Newest first' },
			{ value: 'name:asc', label: 'Name A to Z' }
		]
	} as const;
	return {
		spec,
		get value() {
			return s.value;
		},
		get label() {
			return spec.options.find((o) => o.value === s.value)!.label;
		},
		set: vi.fn((v: string) => {
			s.value = v;
		}),
		applied: vi.fn()
	};
}

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

describe('SortMenu', () => {
	it('SortMenu marks the current option and is named Sort', async () => {
		const sort = fakeSort();
		const target = document.body.appendChild(document.createElement('div'));
		component = mount(SortMenu, { target, props: { sort } });
		flushSync();
		const trigger = target.querySelector<HTMLButtonElement>('button')!;
		expect(trigger.textContent?.replace(/\s+/g, ' ').trim()).toBe('Sort: Newest first');
		trigger.click();
		const menu = await shown('[role="menu"]');
		// "Sort" is said once: by the radio group, not again by the menu (A-M11)
		expect(menu.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe('Sort');
		expect(menu.getAttribute('aria-label')).toBeNull();
		const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
		expect(items.map((i) => i.textContent?.trim())).toEqual(['Newest first', 'Name A to Z']);
		expect(items.map((i) => i.getAttribute('aria-checked'))).toEqual(['true', 'false']);
		items[1]!.click();
		await until(() => expect(sort.set).toHaveBeenCalledWith('name:asc'));
		await until(() =>
			expect(trigger.textContent?.replace(/\s+/g, ' ').trim()).toBe('Sort: Name A to Z')
		);
	});
});
