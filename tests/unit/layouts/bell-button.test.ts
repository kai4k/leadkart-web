/**
 * The bell's live region speaks only when the count RISES: not for the first value read (a page load), and not for
 * a fall caused by the person's own reads (INB-M6).
 */
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import BellHost from '../stubs/BellHost.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let set: (count: number, ready?: boolean) => void;

beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(BellHost, { target, props: { drive: (s) => (set = s) } });
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const spoken = () => target.querySelector('[role="status"]')?.textContent;
async function move(count: number): Promise<void> {
	set(count);
	flushSync();
	await tick();
	await tick();
}

describe('the bell announcement', () => {
	it('is silent for the first count read, and for a count still on its way', async () => {
		set(0, false);
		flushSync();
		await tick();
		expect(spoken()).toBe('');
		await move(3);
		expect(spoken()).toBe('');
	});

	it('is silent when the count falls', async () => {
		await move(3);
		await move(2);
		expect(spoken()).toBe('');
	});

	it('speaks when the count rises, and again when it rises to the same words a second time', async () => {
		await move(3);
		await move(4);
		expect(spoken()).toBe('Notifications, 4 new');
		await move(3);
		await move(4);
		expect(spoken()).toBe('Notifications, 4 new');
	});
});
