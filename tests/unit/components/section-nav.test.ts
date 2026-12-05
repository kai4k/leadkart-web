/**
 * SectionNav: the tab row of a settings or tenant-context section. Plain links in a named `<nav>`;
 * the current one says so with `aria-current="page"`.
 */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Building2 } from '#lib/icons/index.ts';
import { fakeScrollRow, lefts } from '../helpers/scroll-row.ts';

const pageUrl = vi.hoisted(() => ({ value: new URL('http://localhost/settings/tenant/profile') }));
vi.mock('$app/state', () => ({
	page: {
		get url() {
			return pageUrl.value;
		}
	}
}));

import SectionNav from '#lib/layouts/SectionNav.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const items = [
	{ href: '/settings/tenant/profile', label: 'Profile', icon: Building2 },
	{ href: '/settings/tenant/settings', label: 'Settings' },
	{ href: '/settings/tenant/activity', label: 'Activity', count: 3 }
];
const render = () => {
	component = mount(SectionNav, { target, props: { items, label: 'Tenant sections' } as never });
	flushSync();
};

beforeEach(() => {
	pageUrl.value = new URL('http://localhost/settings/tenant/profile');
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

describe('SectionNav', () => {
	it('is one nav named by its label, made of links', () => {
		render();
		const nav = document.querySelectorAll('nav');
		expect(nav).toHaveLength(1);
		expect(nav[0]!.getAttribute('aria-label')).toBe('Tenant sections');
		const links = [...nav[0]!.querySelectorAll('a')];
		expect(links.map((a) => a.getAttribute('href'))).toEqual(items.map((t) => t.href));
		// (the row's scroll arrows are its only buttons)
		expect(nav[0]!.querySelector('button:not([data-scroll-cue])')).toBeNull();
	});

	it('marks the current tab aria-current="page" and no other', () => {
		render();
		const current = [...document.querySelectorAll('[aria-current]')];
		expect(current).toHaveLength(1);
		expect(current[0]!.textContent?.trim()).toBe('Profile');
		expect(current[0]!.getAttribute('aria-current')).toBe('page');
	});

	it('follows the route, a child path keeps its tab current', () => {
		pageUrl.value = new URL('http://localhost/settings/tenant/activity/2026');
		render();
		expect(document.querySelector('[aria-current="page"]')!.textContent?.trim()).toMatch(
			/^Activity\s*3/
		);
	});

	it('shows a count as a neutral number beside the label, and none when there is no count', () => {
		render();
		const counts = [...document.querySelectorAll('[data-count]')];
		expect(counts.map((c) => c.textContent?.trim())).toEqual(['3']);
		expect(counts[0]!.closest('a')!.getAttribute('href')).toBe('/settings/tenant/activity');
	});

	it('is a vertical list when the app frame has three panes', () => {
		render();
		expect(document.querySelector('ul')!.className).toContain('@min-[1100px]/app-frame:flex-col');
	});
});

describe('SectionNav: narrow', () => {
	const many = [
		{ href: '/s/one', label: 'One' },
		{ href: '/s/two', label: 'Two' },
		{ href: '/s/three', label: 'Three' },
		{ href: '/s/four', label: 'Four' },
		{ href: '/s/five', label: 'Five' }
	];
	const renderMany = (items: typeof many, path = '/s/two') => {
		pageUrl.value = new URL(`http://localhost${path}`);
		component = mount(SectionNav, { target, props: { items, label: 'Sections' } as never });
		flushSync();
	};
	const trigger = () => document.querySelector<HTMLButtonElement>('[data-section-nav-trigger]');

	it('is its own size container, so it reads its own width', () => {
		render();
		expect(document.querySelector('nav')!.classList.contains('@container/section-nav')).toBe(true);
	});

	it('four items or fewer: a segmented control that never wraps, no popover', () => {
		renderMany(many.slice(0, 4));
		const list = document.querySelector('ul')!;
		expect(list.classList.contains('flex-nowrap')).toBe(true);
		expect(list.classList.contains('flex-wrap')).toBe(false);
		expect(list.classList.contains('hidden')).toBe(false);
		expect(trigger()).toBeNull();
	});

	it('names always show (I-L3): no label truncates, the row scrolls inside itself, the vertical list wraps', () => {
		renderMany(many.slice(0, 4));
		expect(document.querySelectorAll('.truncate')).toHaveLength(0);
		const scroller = document.querySelector('ul')!.parentElement!;
		expect(scroller.hasAttribute('data-scroll-inside')).toBe(true);
		expect(scroller.className).toContain('overflow-x-auto');
		const label = document.querySelector('li > a > span')!;
		expect(label.className).toContain('whitespace-nowrap');
		expect(label.className).toContain('@min-[1100px]/app-frame:whitespace-normal');
	});

	it('the popover trigger says it is the section navigation (M-L5)', () => {
		renderMany(many);
		expect(trigger()!.getAttribute('aria-label')).toBe('Sections: Two');
	});

	it('a count is announced as a count, the visible number hidden from assistive tech (M-L6)', () => {
		render();
		const count = document.querySelector('[data-count]')!;
		expect(count.getAttribute('aria-hidden')).toBe('true');
		expect(count.nextElementSibling!.className).toContain('sr-only');
		expect(count.nextElementSibling!.textContent).toMatch(/3/);
	});

	it('the default (three items) never wraps either', () => {
		render();
		expect(document.querySelector('ul')!.classList.contains('flex-wrap')).toBe(false);
	});

	it('more than four: a popover trigger names the current item and shows below 640 px of nav width', () => {
		renderMany(many);
		expect(trigger()!.textContent).toContain('Two');
		expect(trigger()!.className).toContain('@min-[640px]/section-nav:hidden');
		expect(trigger()!.getAttribute('aria-label') ?? trigger()!.textContent).toBeTruthy();
	});

	it('more than four: the segmented list shows from 640 px of nav width, and as the vertical list in a 3-pane frame', () => {
		renderMany(many);
		const tray = document.querySelector('[data-section-nav-row]')!;
		expect(tray.classList.contains('hidden')).toBe(true);
		expect(tray.className).toContain('@min-[640px]/section-nav:flex');
		expect(tray.className).toContain('@min-[1100px]/app-frame:flex');
		expect(document.querySelector('ul')!.classList.contains('flex-wrap')).toBe(false);
	});

	it('more than four: the trigger is hidden in a 3-pane frame, where the list is vertical', () => {
		renderMany(many);
		expect(trigger()!.className).toContain('@min-[1100px]/app-frame:hidden');
	});

	it('opening the popover lists every item as a link, the current one aria-current="page"', async () => {
		renderMany(many);
		trigger()!.click();
		flushSync();
		await vi.waitFor(() =>
			expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull()
		);
		const content = document.querySelector('[data-slot="popover-content"]')!;
		const links = [...content.querySelectorAll('a')];
		expect(links.map((a) => a.getAttribute('href'))).toEqual(many.map((i) => i.href));
		expect(content.querySelector('[aria-current="page"]')!.textContent?.trim()).toBe('Two');
	});
});

// the dock's cue, the same everywhere (owner, 2026-12-04): a fade and an arrow at each edge that has more
describe('SectionNav: a row that outruns its room', () => {
	const scroller = () => document.querySelector<HTMLElement>('[data-scroll-inside]')!;
	const arrow = (side: 'back' | 'forward') =>
		document.querySelector<HTMLButtonElement>(`[data-scroll-cue="${side}"]`)!;
	let row: ReturnType<typeof fakeScrollRow>;
	beforeEach(() => {
		row = fakeScrollRow(scroller);
	});
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('shows a named arrow, out of the tab order, only at an edge with more items; none while it fits', () => {
		render();
		row.lay(300, 300);
		expect(arrow('back').hasAttribute('data-hidden')).toBe(true);
		expect(arrow('forward').hasAttribute('data-hidden')).toBe(true);
		row.lay(500, 300, 0);
		expect(arrow('back').hasAttribute('data-hidden')).toBe(true);
		expect(arrow('forward').hasAttribute('data-hidden')).toBe(false);
		expect(scroller().parentElement!.hasAttribute('data-scroll-forward')).toBe(true);
		row.lay(500, 300, 200);
		expect(arrow('back').hasAttribute('data-hidden')).toBe(false);
		expect(arrow('forward').hasAttribute('data-hidden')).toBe(true);
		for (const [side, name] of [
			['back', 'Show earlier sections'],
			['forward', 'Show more sections']
		] as const) {
			expect(arrow(side).getAttribute('aria-label')).toBe(name);
			expect(arrow(side).getAttribute('aria-controls')).toBe(scroller().id);
			expect(arrow(side).tabIndex).toBe(-1);
		}
	});

	it('an arrow pages the row towards its edge', () => {
		render();
		row.lay(800, 300, 100);
		const scrollBy = row.spyScrollBy();
		arrow('forward').click();
		arrow('back').click();
		expect(lefts(scrollBy)).toEqual([300, -300]);
	});

	// controller, 2026-12-04: the row sits inside the page's scroller, so a vertical wheel over it is the page's
	it('leaves a vertical wheel to the page, even over a row with more to show', () => {
		render();
		row.lay(800, 300, 100);
		const down = row.wheel({ deltaY: 100 });
		expect(down.defaultPrevented).toBe(false);
		expect(scroller().scrollLeft).toBe(100);
	});

	it('keeps the current item in view by scrolling only the row (never the page around it)', () => {
		pageUrl.value = new URL('http://localhost/settings/tenant/activity');
		const scrollIntoView = vi.fn();
		Element.prototype.scrollIntoView = scrollIntoView;
		render();
		const scrollBy = row.spyScrollBy();
		row.placeAt(scroller(), 0, 300);
		row.placeAt(document.querySelector('[aria-current="page"]')!, 420, 60);
		row.lay(500, 300, 0);
		expect(lefts(scrollBy)).toEqual([180]);
		expect(scrollIntoView).not.toHaveBeenCalled();
	});
});
