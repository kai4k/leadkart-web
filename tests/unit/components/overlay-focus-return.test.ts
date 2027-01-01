import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import FocusReturnHost from '../stubs/FocusReturnHost.svelte';

/**
 * WebKit does not focus a button on a mouse click, so bits-ui has no focused element to restore on
 * close. jsdom behaves the same way (`click()` never focuses), which makes it a faithful stand-in:
 * the shared Dialog, Sheet and AlertDialog content must return focus to the control that was clicked.
 */

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

describe.each(['dialog', 'sheet', 'alert-dialog'] as const)('%s focus return', (kind) => {
	it('returns focus to a clicked trigger that was never focused', async () => {
		target = document.body.appendChild(document.createElement('div'));
		component = mount(FocusReturnHost, { target, props: { kind } });
		flushSync();
		const invoker = target.querySelector<HTMLButtonElement>('[data-testid="invoker"]')!;
		expect(document.activeElement).toBe(document.body);
		invoker.click();
		flushSync();
		// the overlay opens and closes through a chain of timers and frames: a fixed pause lost that race when the
		// full run loaded the machine (each link fired late), so the test waits for what it asserts
		// open = drawn AND holding focus (its open auto-focus ran, which is where the invoker is remembered)
		await vi.waitFor(() => {
			const surface = document.querySelector('[role="dialog"], [role="alertdialog"]');
			expect(surface?.contains(document.activeElement)).toBe(true);
		});

		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		flushSync();
		await vi.waitFor(() => {
			flushSync();
			expect(document.querySelector('[role="dialog"], [role="alertdialog"]')).toBeNull();
			expect(document.activeElement).toBe(invoker);
		});
	});
});

/** The focus-return helper on its own: when it returns focus and, as important, when it must not. */
describe('createFocusReturn', () => {
	const fire = (handler: (e: Event) => void, surface: HTMLElement) => {
		const event = new Event('autofocus', { cancelable: true });
		surface.addEventListener('autofocus', handler, { once: true });
		surface.dispatchEvent(event);
		return event;
	};
	const click = (el: HTMLElement) => el.click();
	const setup = () => {
		document.body.innerHTML =
			'<main id="m" tabindex="-1"><button id="a">a</button><button id="b">b</button></main><div id="surface"><input id="field" /></div>';
		return {
			a: document.getElementById('a') as HTMLElement,
			main: document.getElementById('m') as HTMLElement,
			surface: document.getElementById('surface') as HTMLElement,
			field: document.getElementById('field') as HTMLElement
		};
	};
	const closeTo = async () =>
		(await import('#lib/components/ui/overlay-focus.ts')).createFocusReturn();

	it('returns focus to a clicked control that does not hold focus', async () => {
		const { a, surface } = setup();
		const fr = await closeTo();
		click(a);
		fire(fr.open(), surface);
		expect(fire(fr.close(), surface).defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(a);
	});

	it('leaves a keyboard open to bits-ui: the invoker already holds focus', async () => {
		const { a, surface } = setup();
		const fr = await closeTo();
		a.focus();
		click(a); // Enter / Space on a focused button is a click
		fire(fr.open(), surface);
		expect(fire(fr.close(), surface).defaultPrevented).toBe(false);
	});

	it('a caller preventDefault wins', async () => {
		const { a, surface } = setup();
		const fr = await closeTo();
		click(a);
		fire(fr.open(), surface);
		const event = new Event('autofocus', { cancelable: true });
		surface.addEventListener(
			'autofocus',
			fr.close((e) => e.preventDefault()),
			{ once: true }
		);
		surface.dispatchEvent(event);
		expect(document.activeElement).not.toBe(a);
	});

	it('returns to the clicked control however long the surface took to open', async () => {
		const { a, surface } = setup();
		const fr = await closeTo();
		click(a);
		const now = performance.now();
		const spy = vi.spyOn(performance, 'now').mockReturnValue(now + 60_000); // it read first
		fire(fr.open(), surface);
		spy.mockRestore();
		expect(fire(fr.close(), surface).defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(a);
	});

	it('forgets the click once a key is pressed: a shortcut opened it', async () => {
		const { a, surface } = setup();
		const fr = await closeTo();
		click(a);
		document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true }));
		fire(fr.open(), surface);
		expect(fire(fr.close(), surface).defaultPrevented).toBe(false);
	});

	it('does not return to a trigger that left the page', async () => {
		const { a, surface } = setup();
		const fr = await closeTo();
		click(a);
		fire(fr.open(), surface);
		a.remove();
		expect(fire(fr.close(), surface).defaultPrevented).toBe(false);
	});

	it('never lets the opening event decide: bits-ui hands over an undispatched event, so a clicked control is the invoker even when the event target contains it', async () => {
		const { a, surface } = setup();
		const fr = await closeTo();
		click(a);
		// bits-ui's own shape is an undispatched event (target and currentTarget null); an event aimed at an
		// ancestor of the clicked control must not change the answer
		const open = new Event('autofocus', { cancelable: true });
		Object.defineProperty(open, 'currentTarget', { value: document.body });
		fr.open()(open);
		expect(fire(fr.close(), surface).defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(a);
	});

	it('does not take a tabindex=-1 container as the invoker', async () => {
		const { surface, main, field } = setup();
		const fr = await closeTo();
		click(main); // not a control: tabindex -1
		fire(fr.open(), surface);
		expect(fire(fr.close(), surface).defaultPrevented).toBe(false);
		expect(field).not.toBe(document.activeElement);
	});

	it('a nested overlay opened from a sheet returns to the clicked control, not the sheet field', async () => {
		const { a, surface, field } = setup();
		const fr = await closeTo();
		field.focus(); // the surface below holds focus on a field
		click(a);
		fire(fr.open(), surface);
		fire(fr.close(), surface);
		expect(document.activeElement).toBe(a);
	});
});

/**
 * A surface whose opener is gone (a sheet that closed before its result opened, an action the result removed): the
 * caller names where focus goes instead, first choice first, so it never falls to `<body>` (WCAG 2.4.3; review M-1).
 */
describe('focusOnClose', () => {
	const closeEvent = () => new Event('autofocus', { cancelable: true });
	const load = async () => (await import('#lib/components/ui/overlay-focus.ts')).focusOnClose;
	const setup = () => {
		document.body.innerHTML =
			'<button id="first">first</button><h2 id="heading" tabindex="-1">Team</h2>';
		return {
			first: document.getElementById('first') as HTMLElement,
			heading: document.getElementById('heading') as HTMLElement
		};
	};

	it('focuses the first target still in the page and keeps the default out', async () => {
		const { first, heading } = setup();
		const focusOnClose = await load();
		const event = closeEvent();
		focusOnClose(() => [first, heading])(event);
		expect(event.defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(first);
	});

	it('falls back to the next target when the first has left the page (or was never drawn)', async () => {
		const { first, heading } = setup();
		const focusOnClose = await load();
		first.remove();
		focusOnClose(() => [null, first, heading])(closeEvent());
		expect(document.activeElement).toBe(heading);
	});

	it('none left: the default runs', async () => {
		const focusOnClose = await load();
		const event = closeEvent();
		focusOnClose(() => [null, undefined])(event);
		expect(event.defaultPrevented).toBe(false);
	});
});
