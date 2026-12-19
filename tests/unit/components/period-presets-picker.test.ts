/** The named periods beside a date range's calendar (W1 exports, Task 5). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { CalendarDate } from '@internationalized/date';
import FilterBar, {
	filterAccept,
	type FilterBarField
} from '#lib/components/data/FilterBar.svelte';
import DateRangePicker from '#lib/components/form/DateRangePicker.svelte';

let component: ReturnType<typeof mount> | undefined;

function render(it_: unknown, props: Record<string, unknown>) {
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(it_ as never, { target, props });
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
			urlFilters: { filters: { from: '2026-10-01', to: '2026-10-31' }, setMany }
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
