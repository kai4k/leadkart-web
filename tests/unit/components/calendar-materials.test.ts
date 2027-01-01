/**
 * Pebble World calendar, date-field segments and the switch fit (spec 7.1): day cells are capsules, the selected day (and
 * the range ends) are a clay pebble in the brand colour, a range runs on the soft brand fill, today is a 3:1 ring, focus is
 * the focus ring; a segment lights with the soft fill; a switch thumb clears its track by at least 1px on every side.
 */
import { type Component, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import CalendarHost from '../stubs/CalendarHost.svelte';
import ChoiceHost from '../stubs/ChoiceHost.svelte';
import DateFieldSegment from '#lib/components/ui/date-field/date-field-segment.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});
function render<P extends Record<string, unknown>>(C: Component<P>, props: Partial<P> = {}) {
	component = mount(C, {
		target: document.body.appendChild(document.createElement('div')),
		props: props as P
	});
	flushSync();
}
const cls = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/);

describe('calendar', () => {
	it('a day is a capsule; the selected day is a clay brand pebble; today is a 3:1 ring; focus is the focus ring', () => {
		render(CalendarHost, { which: 'single' });
		const day = document.querySelector('[data-bits-day][data-selected]');
		const c = cls(day);
		expect(c).toContain('rounded-full');
		expect(c).toContain('data-[selected]:bg-primary');
		expect(c).toContain('data-[selected]:shadow-(--shadow-clay-sm)');
		const all = c.join(' ');
		expect(all).toContain('ring-primary-indicator');
		expect(all).toContain('focus-visible:ring-focus');
		expect(all).not.toContain('ring-ring');
	});
	it('a range runs on the soft fill with clay ends', () => {
		render(CalendarHost, { which: 'range' });
		const start = document.querySelector('[data-bits-day][data-range-start]');
		const all = cls(start).join(' ');
		expect(all).toContain('rounded-full');
		expect(all).toContain('data-[range-start]:shadow-(--shadow-clay-sm)');
		expect(all).toContain('data-[range-end]:shadow-(--shadow-clay-sm)');
		expect(all).toContain('ring-primary-indicator');
		expect(all).not.toContain('ring-ring');
		const cellAll = cls(document.querySelector('[role="gridcell"]')).join(' ');
		expect(cellAll).toContain('[&:has([data-range-middle])]:bg-primary-soft');
		expect(cellAll).toContain('[&:has([data-selected])]:bg-primary-soft');
		expect(cellAll).not.toMatch(/\]:bg-accent/);
	});
});

describe('date-field segment', () => {
	it('lights with the soft brand fill and shows the focus ring', () => {
		render(DateFieldSegment, { part: 'day' });
		const c = cls(document.querySelector('[data-slot="date-field-segment"]')).join(' ');
		expect(c).toContain('focus:bg-primary-soft');
		expect(c).toContain('focus-visible:ring-2');
		expect(c).toContain('focus-visible:ring-focus');
		expect(c).not.toContain('focus:bg-accent');
	});
});

describe('switch fit', () => {
	// tailwind spacing is 4px a step; the border is 1px each side
	const px = (cs: string[], re: RegExp) => Number(cs.join(' ').match(re)![1]) * 4;
	it('the thumb clears the track by 1px or more on every side, in both sizes', () => {
		render(ChoiceHost);
		const track = cls(document.querySelector('[data-slot="switch"]'));
		const thumb = cls(document.querySelector('[data-slot="switch-thumb"]'));
		for (const size of ['default', 'sm']) {
			const h = px(track, new RegExp(`data-\\[size=${size}\\]:h-(\\d+)(?![\\d.])`));
			const w = px(track, new RegExp(`data-\\[size=${size}\\]:w-(\\d+)(?![\\d.])`));
			const t = px(thumb, new RegExp(`group-data-\\[size=${size}\\]/switch:size-(\\d+)(?![\\d.])`));
			expect((h - 2 - t) / 2, `${size} vertical`).toBeGreaterThanOrEqual(1);
			expect((w - 2 - t) / 2, `${size} horizontal rest`).toBeGreaterThanOrEqual(1);
			// checked: the thumb moves by its own width (translate-x-full), so the end gap is the room left of that
			expect(thumb, 'translates by its own width when checked').toContain(
				'data-checked:translate-x-full'
			);
			expect(w - 2 - t - t, `${size} horizontal end`).toBeGreaterThanOrEqual(1);
		}
	});
});
