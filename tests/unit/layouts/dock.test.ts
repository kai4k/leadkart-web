/**
 * The dock: one link per app it is given (in order), the current app marked, counts in the accessible
 * name, one tab stop with arrow-key roving, `g` chords for the apps the viewer can open, `?` for the
 * shortcut sheet. Its look (position, shape, tuck) is tokens and is covered by tests/e2e/dock.spec.ts.
 */
import { createRawSnippet, flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APPS, type AppKey } from '#lib/config/nav.ts';
import { caps } from '../../support/go-personas.ts';
import { fakeScrollRow, lefts } from '../helpers/scroll-row.ts';
import { openDialog, settledAfter } from '../helpers/wait.ts';

const nav = vi.hoisted(() => ({ goto: vi.fn() }));
vi.mock('$app/navigation', () => ({ goto: nav.goto }));

import Dock from '#lib/layouts/Dock.svelte';
import DetailPane from '#lib/components/layout/DetailPane.svelte';

const pick = (...keys: AppKey[]) => keys.map((k) => APPS.find((a) => a.key === k)!);
const SIX = pick('home', 'leads', 'orders', 'stock', 'team', 'settings');

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let component2: ReturnType<typeof mount> | undefined;

async function render(props: Partial<Parameters<typeof Dock>[1]> = {}) {
	component = mount(Dock, {
		target,
		props: { apps: SIX, current: 'home', counts: {}, caps: null, inTenantContext: false, ...props }
	});
	flushSync();
	await tick();
}

const items = () => [...target.querySelectorAll<HTMLAnchorElement>('a[data-app]')];
const press = (key: string, init: KeyboardEventInit = {}, on: EventTarget = document.body) =>
	on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));

beforeEach(() => {
	nav.goto.mockReset();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	if (component2) unmount(component2);
	component2 = undefined;
	document.body.innerHTML = '';
});

describe('items', () => {
	it('renders one link per app, in order, named by the app', async () => {
		await render();
		expect(items().map((a) => a.getAttribute('data-app'))).toEqual([
			'home',
			'leads',
			'orders',
			'stock',
			'team',
			'settings'
		]);
		expect(items().map((a) => a.getAttribute('aria-label'))).toEqual([
			'Home',
			'Leads',
			'Orders',
			'Stock',
			'Team',
			'Settings'
		]);
	});

	it('is a labelled navigation landmark', async () => {
		await render();
		const nav = target.querySelector('nav')!;
		expect(nav.getAttribute('aria-label')).toBe('Apps');
		expect(nav.classList.contains('material-bar')).toBe(true);
	});

	it('marks only the current app', async () => {
		await render({ current: 'orders' });
		expect(items().filter((a) => a.getAttribute('aria-current') === 'page')).toHaveLength(1);
		expect(items()[2]?.getAttribute('aria-current')).toBe('page');
	});

	it('marks none while the current app is not in the dock', async () => {
		await render({ current: null });
		expect(items().some((a) => a.hasAttribute('aria-current'))).toBe(false);
	});

	it('shows two apps for a viewer with two (a new member)', async () => {
		await render({ apps: pick('home', 'settings') });
		expect(items()).toHaveLength(2);
	});
});

describe('counts', () => {
	it('puts the count in the accessible name', async () => {
		await render({ counts: { orders: { n: 7, urgent: false } } });
		expect(items()[2]?.getAttribute('aria-label')).toBe('Orders, 7');
		expect(items()[2]?.querySelector('[data-slot="badge"]')?.textContent).toContain('7');
	});

	it('says an urgent count is urgent, in words', async () => {
		await render({ counts: { leads: { n: 3, urgent: true } } });
		expect(items()[1]?.getAttribute('aria-label')).toBe('Leads, 3, urgent');
		expect(items()[1]?.querySelector('[data-slot="badge"]')?.textContent).toContain('3');
	});

	it('shows no badge for zero or no count', async () => {
		await render({ counts: { orders: { n: 0, urgent: false } } });
		expect(target.querySelector('[data-slot="badge"]')).toBeNull();
		expect(items()[2]?.getAttribute('aria-label')).toBe('Orders');
	});

	it('caps a big count at 99+', async () => {
		await render({ counts: { orders: { n: 250, urgent: false } } });
		expect(items()[2]?.querySelector('[data-slot="badge"]')?.textContent).toContain('99+');
	});
});

describe('roving focus', () => {
	it('has one tab stop: the current app', async () => {
		await render({ current: 'orders' });
		expect(items().map((a) => a.tabIndex)).toEqual([-1, -1, 0, -1, -1, -1]);
	});

	it('falls back to the first app when none is current', async () => {
		await render({ current: null });
		expect(items().map((a) => a.tabIndex)).toEqual([0, -1, -1, -1, -1, -1]);
	});

	it('moves with the arrow keys, Home and End, and the tab stop follows', async () => {
		await render({ current: 'home' });
		items()[0]!.focus();
		press('ArrowRight', {}, document.activeElement!);
		flushSync();
		expect(document.activeElement).toBe(items()[1]);
		expect(items()[1]!.tabIndex).toBe(0);
		expect(items()[0]!.tabIndex).toBe(-1);
		press('End', {}, document.activeElement!);
		expect(document.activeElement).toBe(items()[5]);
		press('ArrowRight', {}, document.activeElement!);
		expect(document.activeElement).toBe(items()[0]);
		press('ArrowLeft', {}, document.activeElement!);
		expect(document.activeElement).toBe(items()[5]);
		press('Home', {}, document.activeElement!);
		expect(document.activeElement).toBe(items()[0]);
	});

	it('uses up and down when the dock runs vertically (flex column)', async () => {
		await render();
		target.querySelector<HTMLElement>('nav')!.style.flexDirection = 'column';
		items()[0]!.focus();
		press('ArrowRight', {}, document.activeElement!);
		expect(document.activeElement).toBe(items()[0]);
		press('ArrowDown', {}, document.activeElement!);
		expect(document.activeElement).toBe(items()[1]);
	});
});

describe('g chords', () => {
	it('g then t goes to Team when Team is in the dock', async () => {
		await render();
		press('g');
		press('t');
		expect(nav.goto).toHaveBeenCalledTimes(1);
		expect(nav.goto.mock.calls[0]?.[0]).toBe('/settings/users');
	});

	it('does nothing for an app the viewer cannot open', async () => {
		await render({ apps: pick('home', 'settings') });
		press('g');
		press('t');
		expect(nav.goto).not.toHaveBeenCalled();
	});

	it('does nothing without the g first, or after a modifier', async () => {
		await render();
		press('t');
		press('g', { ctrlKey: true });
		press('t');
		expect(nav.goto).not.toHaveBeenCalled();
	});

	it('is ignored while typing in a field', async () => {
		await render();
		const input = document.body.appendChild(document.createElement('input'));
		input.focus();
		press('g', {}, input);
		press('t', {}, input);
		expect(nav.goto).not.toHaveBeenCalled();
	});

	it('is ignored inside an open dialog or menu (the keys belong to it)', async () => {
		await render();
		for (const role of ['dialog', 'menu', 'listbox']) {
			const box = document.body.appendChild(document.createElement('div'));
			box.setAttribute('role', role);
			const inner = box.appendChild(document.createElement('button'));
			inner.focus();
			await settledAfter(() => {
				press('g', {}, inner);
				press('t', {}, inner);
				press('?', { shiftKey: true }, inner);
			});
		}
		expect(nav.goto).not.toHaveBeenCalled();
		expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
	});

	it('goes where THIS viewer can open: a roles-only admin gets Roles for Team', async () => {
		await render({ caps: caps(['identity.roles.view']) });
		press('g');
		press('t');
		expect(nav.goto.mock.calls[0]?.[0]).toBe('/settings/roles');
		expect(items()[4]?.getAttribute('href')).toBe('/settings/roles');
	});

	it('a pending g takes the next key before a record key (g c, g l with focus in a record)', async () => {
		await render({ apps: pick('home', 'leads', 'companies') });
		const call = vi.fn();
		const logCall = vi.fn();
		const record = document.body.appendChild(document.createElement('div'));
		component2 = mount(DetailPane as never, {
			target: record,
			props: {
				title: createRawSnippet(() => ({ render: () => '<span>Sunrise Pharma</span>' })),
				children: createRawSnippet(() => ({
					render: () => '<div><button type="button">Act</button></div>'
				})),
				keys: { c: call, l: logCall }
			}
		});
		flushSync();
		const inner = record.querySelector('button')!;
		inner.focus();
		// a real key press is cancelable: what a handler prevents, the next one sees
		const hit = (key: string) => press(key, { cancelable: true }, inner);
		hit('g');
		hit('c');
		expect(call).not.toHaveBeenCalled();
		expect(nav.goto).toHaveBeenCalledTimes(1);
		hit('g');
		hit('l');
		expect(logCall).not.toHaveBeenCalled();
		expect(nav.goto).toHaveBeenCalledTimes(2);
		// a key that is no chord still belongs to the g: no record key fires
		hit('g');
		hit('c');
		hit('g');
		hit('w');
		expect(call).not.toHaveBeenCalled();
		// with no g pending the record's key is the record's
		hit('c');
		expect(call).toHaveBeenCalledTimes(1);
	});

	it('g chords and ? do nothing while the person has single-key shortcuts off (WCAG 2.1.4)', async () => {
		await render();
		document.documentElement.setAttribute('data-shortcuts', 'off');
		try {
			await settledAfter(() => {
				press('g');
				press('t');
				press('?', { shiftKey: true });
			});
			expect(nav.goto).not.toHaveBeenCalled();
			expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
		} finally {
			document.documentElement.removeAttribute('data-shortcuts');
		}
	});

	it('forgets the g after a different key', async () => {
		await render();
		press('g');
		press('x');
		press('t');
		expect(nav.goto).not.toHaveBeenCalled();
	});
});

describe('shortcut sheet', () => {
	it('? opens it, named, listing the chords of the apps in the dock only', async () => {
		await render({ apps: pick('home', 'leads', 'settings') });
		expect(document.querySelector('[role="dialog"]')).toBeNull();
		press('?', { shiftKey: true });
		const dialog = await openDialog('Keyboard shortcuts');
		expect(dialog.textContent).toContain('Leads');
		expect(dialog.textContent).not.toContain('Team');
	});

	it('does not open while typing', async () => {
		await render();
		const input = document.body.appendChild(document.createElement('input'));
		input.focus();
		await settledAfter(() => press('?', { shiftKey: true }, input));
		expect(document.querySelector('[role="dialog"]')).toBeNull();
	});
});

describe('sideways scroll (the apps outrun the bar)', () => {
	const list = () => target.querySelector<HTMLElement>('[data-dock-list]')!;
	const arrow = (side: 'back' | 'forward') =>
		target.querySelector<HTMLButtonElement>(`[data-scroll-cue="${side}"]`)!;
	let row: ReturnType<typeof fakeScrollRow>;
	beforeEach(() => {
		row = fakeScrollRow(list);
	});
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});
	const lay = (content: number, visible: number, at = 0) => row.lay(content, visible, at);
	const wheel = (init: WheelEventInit) => row.wheel(init);
	const spyScrollBy = () => row.spyScrollBy();
	const placeAt = (el: Element, left: number, width: number) => row.placeAt(el, left, width);

	it('shows no arrow while every app fits', async () => {
		await render();
		lay(600, 600);
		expect(arrow('back').hasAttribute('data-hidden')).toBe(true);
		expect(arrow('forward').hasAttribute('data-hidden')).toBe(true);
		expect(target.querySelector('nav')!.hasAttribute('data-scroll-forward')).toBe(false);
	});

	it('shows an arrow (and marks its edge for the fade) only at an edge with more apps', async () => {
		await render();
		lay(900, 600, 0);
		expect(arrow('back').hasAttribute('data-hidden')).toBe(true);
		expect(arrow('forward').hasAttribute('data-hidden')).toBe(false);
		expect(target.querySelector('nav')!.hasAttribute('data-scroll-forward')).toBe(true);
		lay(900, 600, 150);
		expect(arrow('back').hasAttribute('data-hidden')).toBe(false);
		expect(arrow('forward').hasAttribute('data-hidden')).toBe(false);
		lay(900, 600, 300);
		expect(arrow('back').hasAttribute('data-hidden')).toBe(false);
		expect(arrow('forward').hasAttribute('data-hidden')).toBe(true);
	});

	it('the arrows are named buttons, out of the tab order (the arrow keys bring each app into view)', async () => {
		await render();
		lay(900, 600, 150);
		for (const [side, name] of [
			['back', 'Show earlier apps'],
			['forward', 'Show more apps']
		] as const) {
			expect(arrow(side).getAttribute('type')).toBe('button');
			expect(arrow(side).getAttribute('aria-label')).toBe(name);
			expect(arrow(side).getAttribute('aria-controls')).toBe(list().id);
			expect(arrow(side).tabIndex).toBe(-1);
		}
	});

	it('an arrow pages by the span clear of both fades, towards its edge (no app jumps from fade to fade)', async () => {
		await render();
		row.style.scrollPaddingInlineStart = '50px';
		const scrollBy = spyScrollBy();
		lay(900, 600, 150);
		// (the current app's own reveal, as the list became scrollable)
		scrollBy.mockClear();
		arrow('forward').click();
		arrow('back').click();
		expect(lefts(scrollBy)).toEqual([500, -500]);
		expect(scrollBy.mock.calls.map(([o]) => (o as ScrollToOptions).behavior)).toEqual([
			'smooth',
			'smooth'
		]);
	});

	// review M1: only a press on an arrow holds it (its hit area outlasts its hide, `layouts.css`): while the list it
	// moved is moving, and one hold (`--scroll-cue-hold`) after it stops
	it('a press on an arrow holds the arrows while the list moves and for one hold after', async () => {
		await render();
		lay(900, 600, 150);
		spyScrollBy();
		arrow('forward').style.setProperty('--scroll-cue-hold', '480ms');
		vi.useFakeTimers();
		try {
			arrow('forward').click();
			flushSync();
			expect(arrow('forward').hasAttribute('data-held')).toBe(true);
			vi.advanceTimersByTime(400);
			// the list is still moving: the hold counts from its last move
			lay(900, 600, 300);
			vi.advanceTimersByTime(400);
			flushSync();
			expect(arrow('forward').hasAttribute('data-held')).toBe(true);
			expect(arrow('forward').hasAttribute('data-hidden')).toBe(true);
			vi.advanceTimersByTime(80);
			flushSync();
			expect(arrow('forward').hasAttribute('data-held')).toBe(false);
		} finally {
			vi.useRealTimers();
		}
	});

	it('an arrow hidden by anything but its press (a wheel, a reveal) is not held', async () => {
		await render();
		lay(900, 600, 250);
		wheel({ deltaY: 100 });
		lay(900, 600, 300);
		expect(arrow('forward').hasAttribute('data-hidden')).toBe(true);
		expect(arrow('forward').hasAttribute('data-held')).toBe(false);
	});

	// review (last round) 1: the hold belongs to the arrow that was pressed
	it('a press on the forward arrow never holds the start arrow, hidden by a wheel back to the start', async () => {
		await render();
		lay(900, 600, 150);
		spyScrollBy();
		arrow('forward').style.setProperty('--scroll-cue-hold', '480ms');
		vi.useFakeTimers();
		try {
			arrow('forward').click();
			lay(900, 600, 0);
			flushSync();
			expect(arrow('back').hasAttribute('data-hidden')).toBe(true);
			expect(arrow('back').hasAttribute('data-held')).toBe(false);
			expect(arrow('forward').hasAttribute('data-held')).toBe(true);
		} finally {
			vi.useRealTimers();
		}
	});

	// review (last round) 4: the hold runs from the press that hid the arrow; a press that moves nothing is not one
	it('a press that moves nothing does not extend the hold', async () => {
		await render();
		lay(900, 600, 150);
		spyScrollBy();
		arrow('forward').style.setProperty('--scroll-cue-hold', '480ms');
		vi.useFakeTimers();
		try {
			arrow('forward').click();
			lay(900, 600, 300);
			vi.advanceTimersByTime(300);
			arrow('forward').click();
			vi.advanceTimersByTime(200);
			flushSync();
			expect(arrow('forward').hasAttribute('data-held')).toBe(false);
		} finally {
			vi.useRealTimers();
		}
	});

	it('a press on an arrow keeps focus where it was (the arrow may hide under it)', async () => {
		await render();
		lay(900, 600, 150);
		const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
		arrow('forward').dispatchEvent(down);
		expect(down.defaultPrevented).toBe(true);
	});

	it('under reduced motion an arrow and a reveal move at once (instant, whatever CSS says)', async () => {
		row.motion.reduced = true;
		await render({ current: 'settings' });
		lay(600, 600, 0);
		const scrollBy = spyScrollBy();
		placeAt(list(), 0, 600);
		placeAt(items().at(-1)!, 650, 80);
		lay(900, 600, 0);
		arrow('forward').click();
		expect(scrollBy.mock.calls.map(([o]) => (o as ScrollToOptions).behavior)).toEqual([
			'instant',
			'instant'
		]);
	});

	it('a vertical wheel scrolls the list sideways; a sideways one is left to the browser', async () => {
		await render();
		lay(900, 600, 0);
		const down = wheel({ deltaY: 100 });
		expect(list().scrollLeft).toBe(100);
		expect(down.defaultPrevented).toBe(true);
		const sideways = wheel({ deltaX: 80, deltaY: 10 });
		expect(list().scrollLeft).toBe(100);
		expect(sideways.defaultPrevented).toBe(false);
	});

	it('a wheel in lines or pages moves by a line (16 px) or by the visible width', async () => {
		await render();
		lay(2000, 600, 0);
		expect(wheel({ deltaY: 3, deltaMode: WheelEvent.DOM_DELTA_LINE }).defaultPrevented).toBe(true);
		expect(list().scrollLeft).toBe(48);
		lay(2000, 600, 48);
		wheel({ deltaY: 1, deltaMode: WheelEvent.DOM_DELTA_PAGE });
		expect(list().scrollLeft).toBe(648);
	});

	it('a wheel at the end it points past is left to the page (no input trapped at an edge)', async () => {
		await render();
		lay(900, 600, 300);
		expect(wheel({ deltaY: 100 }).defaultPrevented).toBe(false);
		expect(wheel({ deltaY: -100 }).defaultPrevented).toBe(true);
		lay(900, 600, 0);
		expect(wheel({ deltaY: -100 }).defaultPrevented).toBe(false);
	});

	// review M3: a diagonal trackpad swipe keeps its sideways part (deltaX is physical already)
	it('a diagonal swipe scrolls by its vertical part turned sideways plus its sideways part', async () => {
		await render();
		lay(900, 600, 0);
		expect(wheel({ deltaY: 100, deltaX: 30 }).defaultPrevented).toBe(true);
		expect(list().scrollLeft).toBe(130);
	});

	it('right to left, a diagonal swipe turns its vertical part towards the end and keeps its sideways part', async () => {
		row.style.direction = 'rtl';
		await render();
		lay(900, 600, -100);
		wheel({ deltaY: 100, deltaX: 30 });
		expect(list().scrollLeft).toBe(-170);
	});

	// review M3: the edge is read where the list is now, not where its last scroll event left it (two wheel events in
	// one frame)
	it('a wheel is left to the page at the edge the list has just reached, before its scroll event', async () => {
		await render();
		lay(900, 600, 280);
		list().scrollLeft = 300;
		const down = wheel({ deltaY: 100 });
		expect(down.defaultPrevented).toBe(false);
		expect(list().scrollLeft).toBe(300);
	});

	it('right to left: the wheel scrolls towards the end (negative scrollLeft) and stops at it', async () => {
		row.style.direction = 'rtl';
		await render();
		lay(900, 600, 0);
		expect(wheel({ deltaY: 100 }).defaultPrevented).toBe(true);
		expect(list().scrollLeft).toBe(-100);
		lay(900, 600, -300);
		expect(wheel({ deltaY: 100 }).defaultPrevented).toBe(false);
	});

	it('a wheel over a list that fits is left alone', async () => {
		await render();
		lay(600, 600, 0);
		expect(wheel({ deltaY: 100 }).defaultPrevented).toBe(false);
	});

	it('a list that cannot scroll sideways (the side rail) shows no cue and leaves the wheel alone, even when a name outgrows it', async () => {
		Object.assign(row.style, { overflowX: 'hidden', overflowY: 'auto' });
		await render();
		lay(900, 600, 0);
		expect(arrow('back').hasAttribute('data-hidden')).toBe(true);
		expect(arrow('forward').hasAttribute('data-hidden')).toBe(true);
		expect(target.querySelector('nav')!.hasAttribute('data-scroll-forward')).toBe(false);
		expect(wheel({ deltaY: 100 }).defaultPrevented).toBe(false);
		expect(list().scrollLeft).toBe(0);
	});

	it('the current app comes into view when the list becomes scrollable after the dock opened', async () => {
		await render({ current: 'settings' });
		lay(600, 600, 0);
		const scrollBy = spyScrollBy();
		placeAt(list(), 0, 600);
		placeAt(items().at(-1)!, 650, 80);
		expect(scrollBy).not.toHaveBeenCalled();
		// the window narrows: the apps now outrun the bar, and Settings sits past the end
		lay(900, 600, 0);
		expect(lefts(scrollBy)).toEqual([130]);
		// the person's own scrolling never brings it back
		lay(900, 600, 200);
		expect(scrollBy).toHaveBeenCalledTimes(1);
	});

	// heavy run 2026-12-12: Firefox's range runs a fraction past scrollWidth's whole pixels (909 - 765 = 144, the end at
	// 144.6); stopped at 144, the last app stayed 0.6 px under the edge
	it('a reveal past the end of the range is stopped by the browser, at its own edge', async () => {
		await render({ current: 'home' });
		const scrollBy = spyScrollBy();
		placeAt(list(), 0, 600);
		placeAt(items().at(-1)!, 820, 100);
		lay(900, 600, 0);
		// (a keyboard focus)
		vi.spyOn(HTMLAnchorElement.prototype, 'matches').mockReturnValue(true);
		items().at(-1)!.focus();
		await new Promise((done) => requestAnimationFrame(done));
		expect(lefts(scrollBy)).toEqual([320]);
	});

	// heavy run 2026-12-12 (dock.spec "arrow keys, Home and End", 7 of 96 under load): End set the list off towards the
	// end, Home landed before it had moved, and its reveal, seeing the first app in view, let the list run on to the end
	it('a key reveal judges where the list is heading: Home before End has moved brings the list back', async () => {
		await render({ current: 'home' });
		const scrollBy = spyScrollBy();
		placeAt(list(), 0, 600);
		items().forEach((a, i) => placeAt(a, i * 150, 100));
		lay(900, 600, 0);
		const frame = () => new Promise((done) => requestAnimationFrame(done));
		// (a keyboard focus: jsdom's own :focus-visible guesses from the last event, and a roving focus fools it)
		const matches = HTMLElement.prototype.matches;
		vi.spyOn(HTMLAnchorElement.prototype, 'matches').mockImplementation(function (
			this: HTMLAnchorElement,
			selector: string
		) {
			return selector === ':focus-visible'
				? document.activeElement === this
				: matches.call(this, selector);
		});
		items()[0]!.focus();
		press('End', {}, document.activeElement!);
		await frame();
		// (the list moves only when the browser gets to it: here, not yet)
		expect(lefts(scrollBy)).toEqual([250]);
		press('Home', {}, document.activeElement!);
		await frame();
		expect(lefts(scrollBy)).toEqual([250, 0]);
		// a scroll that stopped elsewhere (a wheel took over) is where the list is: an app in view there stays put
		lay(900, 600, 100);
		list().dispatchEvent(new Event('scrollend'));
		for (const _ of [1, 2, 3]) {
			press('ArrowRight', {}, document.activeElement!);
			await frame();
		}
		expect(document.activeElement).toBe(items()[3]);
		expect(lefts(scrollBy)).toEqual([250, 0]);
	});

	// review of the heavy-run fixes, I-1: Safari up to 18 (iOS PWA too) never fires scrollend, so a reveal the person
	// interrupts must clear its aim by itself or the next reveal is judged against a place the row is not heading to
	it('an interrupted reveal does not outlive the person scrolling away, without scrollend', async () => {
		await render({ current: 'home' });
		// (this engine has no scrollend: nothing below dispatches it)
		const scrollBy = spyScrollBy();
		placeAt(list(), 0, 600);
		items().forEach((a, i) => placeAt(a, i * 150, 100));
		lay(900, 600, 0);
		const frame = () => new Promise((done) => requestAnimationFrame(done));
		const matches = HTMLElement.prototype.matches;
		vi.spyOn(HTMLAnchorElement.prototype, 'matches').mockImplementation(function (
			this: HTMLAnchorElement,
			selector: string
		) {
			return selector === ':focus-visible'
				? document.activeElement === this
				: matches.call(this, selector);
		});
		items()[0]!.focus();
		press('End', {}, document.activeElement!);
		await frame();
		expect(lefts(scrollBy)).toEqual([250]);
		// the reveal runs towards 250, then the person's swipe takes the row back: away from where it was heading
		lay(900, 600, 100);
		list().dispatchEvent(new Event('scroll'));
		lay(900, 600, 20);
		list().dispatchEvent(new Event('scroll'));
		// an app past the edge where the row is (not where it was heading) is brought into view
		items()[4]!.focus();
		await frame();
		expect(lefts(scrollBy)).toEqual([250, 100]);
	});
});
