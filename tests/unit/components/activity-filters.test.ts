/**
 * ADR 0076 A3: the company feed can be narrowed by who did it (a member who left is found too) and when. "Who did
 * it" is a typeahead over Go's directory search, never the whole company read into a list (RW3-M4).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import ActivityFilters from '#lib/features/audit/components/ActivityFilters.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

function render(over: Partial<ComponentProps<typeof ActivityFilters>> = {}) {
	const onActorChange = vi.fn();
	const onRangeChange = vi.fn();
	const picker = {
		options: [
			{ value: 'm1', label: 'Asha Rao' },
			{ value: 'm2', label: 'Ravi Kumar (left)' }
		],
		loading: false,
		emptyState: 'Type at least two characters',
		setQuery: vi.fn()
	};
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ActivityFilters, {
		target,
		props: {
			picker,
			actor: '',
			range: { start: '', end: '' },
			onActorChange,
			onRangeChange,
			...over
		}
	});
	flushSync();
	return { onActorChange, onRangeChange, picker };
}

describe('ActivityFilters', () => {
	it('"Who did it" is a typeahead, not a list of the whole company', () => {
		render();
		expect(target.querySelector('select')).toBeNull();
		const field = target.querySelector<HTMLElement>('[role="combobox"]');
		expect(field?.textContent).toContain('Everyone');
	});

	it('names the chosen actor, whether or not the last search still lists them', () => {
		render({ actor: 'm9', actorLabel: 'Bina Boss (left)' });
		expect(target.querySelector('[role="combobox"]')?.textContent).toContain('Bina Boss (left)');
	});

	it('has a date range to narrow by when', () => {
		render();
		expect(target.textContent).toContain('When');
		expect(target.querySelectorAll('[role="group"]').length).toBeGreaterThan(0);
	});
});
