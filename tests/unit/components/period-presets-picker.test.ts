/** The named periods beside a date range's calendar (W1 exports, Task 5). */
import { fakeUrlFilters } from '../../support/url-filters-fake.ts';
import { type Component, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarDate } from '@internationalized/date';
import FilterBar, {
	filterAccept,
	type FilterBarField
} from '#lib/components/data/FilterBar.svelte';
import FilterChips from '#lib/components/data/FilterChips.svelte';
import DateRangePicker from '#lib/components/form/DateRangePicker.svelte';

let component: ReturnType<typeof mount> | undefined;

function render<P extends Record<string, unknown>>(it_: Component<P>, props: Partial<P> = {}) {
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(it_, { target, props: props as P });
	flushSync();
}
const button = (name: string) =>
	[...document.querySelectorAll('button')].find(
		(b) => b.getAttribute('aria-label') === name || b.textContent?.trim() === name
	);
function press(name: string) {
	button(name)!.click();
	flushSync();
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-12-17T06:00:00Z'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	vi.useRealTimers();
});

describe('period presets on a date range', () => {
	it('the picker sets both ends from a preset and closes', async () => {
		const onValueStringChange = vi.fn();
		render(DateRangePicker, {
			label: 'Period',
			presets: ['this-quarter', 'last-quarter'],
			today: new CalendarDate(2026, 4, 10),
			onValueStringChange
		});
		press('Open calendar, Period');
		press('Last quarter');
		expect(onValueStringChange).toHaveBeenCalledExactlyOnceWith({
			start: '2026-01-01',
			end: '2026-03-31'
		});
		await vi.waitFor(() => expect(button('Last quarter')).toBeUndefined());
	});

	it('disables a preset that reaches outside minValue / maxValue', () => {
		render(DateRangePicker, {
			label: 'Period',
			presets: ['today', 'this-quarter', 'last-quarter', 'last-fy'],
			today: new CalendarDate(2026, 4, 10),
			minValue: new CalendarDate(2026, 1, 1),
			maxValue: new CalendarDate(2026, 4, 10)
		});
		press('Open calendar, Period');
		expect(
			['Today', 'Last quarter', 'This quarter', 'Last FY'].map((name) => button(name)!.disabled)
		).toEqual([false, false, true, true]);
	});

	it('offers none unless asked', () => {
		render(DateRangePicker, { label: 'Period' });
		press('Open calendar, Period');
		expect(document.querySelector('[role="group"][aria-label="Named periods"]')).toBeNull();
		expect(button('This quarter')).toBeUndefined();
	});

	it('a date-range field with urlKeys from/to round-trips a preset through the URL', async () => {
		const field: FilterBarField = {
			key: 'period',
			label: 'Period',
			type: 'date-range',
			presets: ['last-month'],
			urlKeys: { from: 'from', to: 'to' }
		};
		const setMany = vi.fn();
		render(FilterBar, {
			fields: [field],
			open: true,
			urlFilters: fakeUrlFilters({ filters: { from: '2026-10-01', to: '2026-10-31' }, setMany })
		});
		const months = () =>
			[...document.querySelectorAll('[data-segment="month"]')].map(
				(m) => (m as HTMLInputElement).value
			);
		await vi.waitFor(() => expect(months()).toEqual(['10', '10']));
		press('Open calendar, Period');
		press('Last month');
		expect(setMany).toHaveBeenCalledExactlyOnceWith({ from: '2026-11-01', to: '2026-11-30' });
		expect(Object.keys(filterAccept([field]))).toEqual(['from', 'to']);
	});
});

describe('the chips of a date range with its own URL keys', () => {
	const field: FilterBarField = {
		key: 'period',
		label: 'Period',
		type: 'date-range',
		urlKeys: { from: 'from', to: 'to' }
	};
	const filters = () =>
		fakeUrlFilters({
			activeChips: [
				{ key: 'from', label: 'From', value: '2026-10-01' },
				{ key: 'to', label: 'To', value: '2026-10-31' }
			],
			schema: { from: {}, to: {} },
			setMany: vi.fn(),
			clearValue: vi.fn(),
			clearAll: vi.fn()
		});

	it('shows one per end and removes it', () => {
		const urlFilters = filters();
		render(FilterChips, { fields: [field], urlFilters });
		press('Remove From filter: 2026-10-01');
		expect(urlFilters.clearValue).toHaveBeenCalledExactlyOnceWith('from', '2026-10-01');
		expect(document.body.textContent).toContain('2026-10-31');
	});

	it('clears both ends with "Clear all"', () => {
		const urlFilters = filters();
		render(FilterChips, { fields: [field], urlFilters });
		press('Clear all');
		expect(urlFilters.setMany).toHaveBeenCalledExactlyOnceWith({ from: undefined, to: undefined });
		expect(urlFilters.clearAll).not.toHaveBeenCalled();
	});
});
