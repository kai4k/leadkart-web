import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type Component } from 'svelte';

import LazyPage from '#lib/components/layout/LazyPage.svelte';
import Shown from '../stubs/LazyShown.svelte';

// A page fetched as it opens (`LazyPage`): the import pages and the Import inbox. A chunk that fails to arrive must
// never leave the page on "Loading…" for good: it says so in place, and Try again asks for it again.
const settle = async () => {
	for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
	flushSync();
};

let target: HTMLElement;
let app: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (app) unmount(app);
	app = undefined;
	target.remove();
});

type Load = () => Promise<{ default: Component<{ text: string }> }>;

function host(load: Load) {
	app = mount(LazyPage, {
		target,
		props: {
			// the generic component mounts with its default props type: the stand-in's own is narrower
			load: load as unknown as () => Promise<{ default: Component<Record<string, unknown>> }>,
			props: { text: 'the import page' },
			noun: 'the import'
		}
	});
	flushSync();
}

const status = () => target.querySelector('[role="status"]')?.textContent ?? '';
const tryAgain = () =>
	[...target.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Try again');

describe('LazyPage', () => {
	it('says it is loading, then shows the page, fetched once', async () => {
		const load = vi.fn<Load>(() => Promise.resolve({ default: Shown }));
		host(load);
		expect(status()).toContain('Loading the import');
		await settle();
		expect(target.textContent).toContain('the import page');
		expect(target.querySelector('[role="status"]')).toBeNull();
		expect(load).toHaveBeenCalledTimes(1);
	});

	it('a chunk that fails says so in place, and Try again asks for it again', async () => {
		const load = vi
			.fn<Load>()
			.mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
			.mockResolvedValueOnce({ default: Shown });
		host(load);
		await settle();
		expect(target.textContent).toContain("Couldn't load the import");
		expect(target.textContent).toContain('Check your network');
		expect(target.textContent).not.toContain('Loading the import');
		expect(load).toHaveBeenCalledTimes(1);

		tryAgain()?.click();
		flushSync();
		await settle();
		expect(load).toHaveBeenCalledTimes(2);
		expect(target.textContent).toContain('the import page');
		expect(target.textContent).not.toContain("Couldn't load");
	});

	it('a failure is not retried on its own: only Try again asks again', async () => {
		const load = vi.fn<Load>(() => Promise.reject(new TypeError('offline')));
		host(load);
		await settle();
		await settle();
		expect(load).toHaveBeenCalledTimes(1);
		expect(tryAgain()).toBeDefined();
	});
});
