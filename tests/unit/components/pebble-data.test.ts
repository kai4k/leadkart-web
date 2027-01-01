import { type Component, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DataTableDensityHost from '../stubs/DataTableDensityHost.svelte';
import Progress from '#lib/components/ui/progress/Progress.svelte';
import StepperHost from '../stubs/StonesHost.svelte';
import KanbanHost from '../stubs/KanbanHost.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render<P extends Record<string, unknown>>(
	Component: Component<P>,
	props: Partial<P> = {}
) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(Component, { target, props: props as P });
	flushSync();
}

afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const scroller = () => document.querySelector<HTMLElement>('[data-slot="data-table-scroll"]');

describe('DataTable density comes from the <html data-density> channel', () => {
	afterEach(() => {
		delete document.documentElement.dataset.density;
	});

	it('sets no density of its own when the prop is unset: it inherits <html data-density>', () => {
		document.documentElement.dataset.density = 'compact';
		render(DataTableDensityHost, {});
		expect(scroller()?.hasAttribute('data-density')).toBe(false);
		expect(scroller()?.closest('[data-density]')?.getAttribute('data-density')).toBe('compact');
	});

	it('an explicit prop sets the local override on the scroller', () => {
		document.documentElement.dataset.density = 'compact';
		render(DataTableDensityHost, { density: 'default' });
		expect(scroller()?.dataset.density).toBe('default');
		expect(scroller()?.closest('[data-density]')).toBe(scroller());
	});

	it('cell padding reads the density token, not a per-density class', () => {
		render(DataTableDensityHost, {});
		const cell = document.querySelector<HTMLElement>('tbody td');
		expect(cell?.className).toContain('py-(--density-cell-py)');
		expect(cell?.className).not.toMatch(/\bpy-(2|3\.5)\b/);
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

	it('stacks its label over the bar by default; `inline` puts label, bar and value on one line (the reference’s list meter)', () => {
		render(Progress, { variant: 'meter', value: 40, label: 'Paracip 500', valueLabel: '₹4.1L' });
		expect(document.querySelector('[data-meter-layout]')?.getAttribute('data-meter-layout')).toBe(
			'stacked'
		);
		unmount(component!);
		document.body.innerHTML = '';
		render(Progress, {
			variant: 'meter',
			layout: 'inline',
			value: 40,
			label: 'Paracip 500',
			valueLabel: '₹4.1L'
		});
		const root = document.querySelector<HTMLElement>('[data-meter-layout="inline"]')!;
		const parts = [...root.children];
		// label, the meter, then the value, side by side; the label keeps the meter's name
		expect(parts.map((p) => p.textContent?.trim())).toEqual(['Paracip 500', '', '₹4.1L']);
		expect(parts[1]!.getAttribute('role')).toBe('meter');
		expect(document.getElementById(parts[1]!.getAttribute('aria-labelledby')!)?.textContent).toBe(
			'Paracip 500'
		);
		// a long name wraps to a second line (cut after it, its full text on hover), never the bar or the number
		expect(parts[0]!.className).toContain('line-clamp-2');
		expect(parts[0]!.getAttribute('title')).toBe('Paracip 500');
		expect(parts[2]!.className).toContain('shrink-0');
	});

	it('the other variants stay progress bars', () => {
		render(Progress, { variant: 'success', value: 10, label: 'Upload' });
		expect(document.querySelector('[role="progressbar"]')).not.toBeNull();
		expect(document.querySelector('[role="meter"]')).toBeNull();
	});
});

describe('Meter track and fill', () => {
	it('draws its track on the gated --meter-track and its fill on --app-accent (no dead fallback)', () => {
		render(Progress, { variant: 'meter', value: 40, label: 'Packed' });
		const meter = document.querySelector<HTMLElement>('[role="meter"]');
		expect(meter?.className).toContain('[--trough:var(--meter-track)]');
		expect(meter?.firstElementChild?.className).toContain('bg-(--app-accent)');
		expect(meter?.firstElementChild?.className).not.toContain('var(--app-accent,');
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

	it('aria-current sits on the focused control: the current stone button, not its li', () => {
		render(StepperHost, { onselect: vi.fn() });
		const current = document.querySelectorAll('[aria-current="step"]');
		expect(current).toHaveLength(1);
		expect(current[0].tagName).toBe('BUTTON');
	});

	it('a stone used as a filter is pressed when selected, and has no pressed state otherwise', () => {
		render(StepperHost, { onselect: vi.fn(), selected: 'shipped' });
		const pressed = [...document.querySelectorAll('button')].map((b) =>
			b.getAttribute('aria-pressed')
		);
		expect(pressed).toEqual(['false', 'false', 'true']);
	});

	it('the connector is placed with logical insets (it mirrors in RTL)', () => {
		render(StepperHost, {});
		const connector = document.querySelector('li > span[aria-hidden="true"]');
		expect(connector?.className).not.toMatch(/(^|\s)(left|right)-/);
		expect(connector?.className).toMatch(/\bstart-/);
	});
});
