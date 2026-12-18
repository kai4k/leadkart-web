import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import ModalLayerProbe from '../stubs/ModalLayerProbe.svelte';

/**
 * The modal layer counts each opening for its Portal and holds the Portal back for the one pass between "told to
 * open" and "counted" (`ready`), so the content mounts once under its own key.
 */

let target: HTMLElement;
let component: ReturnType<typeof mount> & { set(value: boolean): void };
const read = () => target.querySelector('[data-testid="layer"]')?.textContent;

function show(initial = false) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ModalLayerProbe, { target, props: { initial } }) as typeof component;
	flushSync();
}

afterEach(() => {
	unmount(component);
	target.remove();
});

describe('modal layer', () => {
	it('is ready and uncounted while closed', () => {
		show();
		expect(read()).toBe('0:true');
	});

	it('counts a modal that is already open at mount before it is drawn', () => {
		show(true);
		expect(read()).toBe('1:true');
	});

	it('counts each opening once, and a close keeps the count (the exit animation plays in place)', () => {
		show();
		component.set(true);
		flushSync();
		expect(read()).toBe('1:true');
		component.set(false);
		flushSync();
		expect(read()).toBe('1:true');
		component.set(true);
		flushSync();
		expect(read()).toBe('2:true');
	});

	it('opening and closing in one tick never leaves the Portal held back', () => {
		show();
		component.set(true);
		component.set(false);
		flushSync();
		expect(read()?.endsWith(':true')).toBe(true);
	});
});
