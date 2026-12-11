import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

// The toaster's chunk fails while `h.fail` is set, then arrives (one arrival per file: see toaster-loader-retry).
const h = vi.hoisted(() => ({ fail: true, asked: 0 }));
vi.mock('#lib/components/ui/sonner/sonner.svelte', async () => {
	h.asked++;
	if (h.fail) throw new TypeError('Failed to fetch dynamically imported module');
	return { default: (await import('../stubs/ToasterStub.svelte')).default };
});

import Toaster from '#lib/components/ui/sonner/ToasterLoader.svelte';

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (app) unmount(app);
	app = undefined;
	document.body.innerHTML = '';
});

describe('the lazy toaster after a failed fetch', () => {
	it('is asked for again when the browser is back online', async () => {
		const target = document.body.appendChild(document.createElement('div'));
		app = mount(Toaster, { target, props: {} });
		await vi.waitFor(() => expect(h.asked).toBe(1));
		await new Promise((resolve) => setTimeout(resolve, 0));
		flushSync();
		expect(target.querySelector('section[aria-live]')).toBeNull();

		h.fail = false;
		window.dispatchEvent(new Event('online'));
		flushSync();
		await vi.waitFor(() => expect(target.querySelector('section[aria-live]')).not.toBeNull());
		expect(h.asked).toBe(2);
	});
});
