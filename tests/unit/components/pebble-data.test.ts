import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import DataTableDensityHost from '../stubs/DataTableDensityHost.svelte';
import Progress from '#lib/components/ui/progress/Progress.svelte';
import StepperHost from '../stubs/StonesHost.svelte';
import KanbanHost from '../stubs/KanbanHost.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render(Component: unknown, props: Record<string, unknown> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(Component as never, { target, props });
	flushSync();
}

afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const scroller = () => document.querySelector<HTMLElement>('[data-slot="data-table-scroll"]');

describe('DataTable density comes from the preference', () => {
	it('is compact when the store says compact and the prop is unset', () => {
		render(DataTableDensityHost, { prefs: { density: 'compact' } });
		expect(scroller()?.dataset.density).toBe('compact');
	});

	it('is default when the store says comfortable', () => {
		render(DataTableDensityHost, { prefs: { density: 'comfortable' } });
		expect(scroller()?.dataset.density).toBe('default');
	});

	it('an explicit prop wins over the store', () => {
		render(DataTableDensityHost, { prefs: { density: 'compact' }, density: 'default' });
		expect(scroller()?.dataset.density).toBe('default');
	});

	it('sits on the sheet material', () => {
		render(DataTableDensityHost, {});
		expect(scroller()?.classList.contains('material-sheet')).toBe(true);
	});
});

describe('Progress meter', () => {
	it('is a meter with its value, a visible label and a visible value', () => {
		render(Progress, { variant: 'meter', value: 40, max: 80, label: 'Packed' });
		const meter = document.querySelector<HTMLElement>('[role="meter"]');
		expect(meter).not.toBeNull();
		expect(meter?.getAttribute('aria-valuenow')).toBe('40');
		expect(meter?.getAttribute('aria-valuemax')).toBe('80');
		expect(document.body.textContent).toContain('Packed');
		expect(document.body.textContent).toContain('50%');
		const labelId = meter?.getAttribute('aria-labelledby');
		expect(labelId && document.getElementById(labelId)?.textContent).toBe('Packed');
	});

	it('shows a caller-written value instead of the percentage', () => {
		render(Progress, {
			variant: 'meter',
			value: 12,
			max: 48,
			label: 'Stock',
			valueLabel: '12 of 48'
		});
		expect(document.body.textContent).toContain('12 of 48');
	});

	it('the other variants stay progress bars', () => {
		render(Progress, { variant: 'success', value: 10, label: 'Upload' });
		expect(document.querySelector('[role="progressbar"]')).not.toBeNull();
		expect(document.querySelector('[role="meter"]')).toBeNull();
	});
});

describe('Kanban materials', () => {
	it('a column is a tray and a card is a clay-sm', () => {
		render(KanbanHost);
		expect(
			document.querySelector('[data-kanban-column]')?.classList.contains('material-tray')
		).toBe(true);
		expect(
			document.querySelector('[data-kanban-card]')?.classList.contains('material-clay-sm')
		).toBe(true);
	});
});

describe('Stepper stones', () => {
	it('marks the current step and fires onselect(stepKey) from a stone', () => {
		const onselect = vi.fn();
		render(StepperHost, { onselect });
		const current = document.querySelectorAll('[aria-current="step"]');
		expect(current).toHaveLength(1);
		expect(current[0].textContent).toContain('Packed');
		const stone = [...document.querySelectorAll('button')].find((b) =>
			b.textContent?.includes('Shipped')
		);
		stone?.click();
		expect(onselect).toHaveBeenCalledWith('shipped');
	});

	it('without onselect the stones are not buttons', () => {
		render(StepperHost, {});
		expect(document.querySelectorAll('button')).toHaveLength(0);
	});
});
