/**
 * ADR 0076 A3: the company feed can be narrowed by who did it (a member who left stays in the list) and when.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import ActivityFilters from '#lib/features/audit/components/ActivityFilters.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const actors = [
	{ value: 'm1', label: 'Asha Rao' },
	{ value: 'm2', label: 'Ravi Kumar (left)' }
];

function render(over: Partial<Parameters<typeof mount<typeof ActivityFilters>>[1]['props']> = {}) {
	const onActorChange = vi.fn();
	const onRangeChange = vi.fn();
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ActivityFilters, {
		target,
		props: {
			actors,
			actor: '',
			range: { start: '', end: '' },
			onActorChange,
			onRangeChange,
			...over
		}
	});
	flushSync();
	return { onActorChange, onRangeChange };
}

describe('ActivityFilters', () => {
	it('offers everyone, a leaver included and marked', () => {
		render();
		const select = target.querySelector('select')!;
		expect([...select.options].map((o) => o.textContent?.trim())).toEqual([
			'Everyone',
			'Asha Rao',
			'Ravi Kumar (left)'
		]);
	});

	it('picking a member reports their membership id', () => {
		const { onActorChange } = render();
		const select = target.querySelector('select')!;
		select.value = 'm2';
		select.dispatchEvent(new Event('change', { bubbles: true }));
		expect(onActorChange).toHaveBeenCalledWith('m2');
	});

	it('has a date range to narrow by when', () => {
		render();
		expect(target.textContent).toContain('When');
		expect(target.querySelectorAll('[role="group"]').length).toBeGreaterThan(0);
	});
});
