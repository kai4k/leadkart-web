import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { toast } from 'svelte-sonner';

// The toaster's chunk fails while `h.fail` is set (offline at start, a deploy replaced it), then arrives. A module
// that arrived stays in the registry, so each file holds one arrival (the `online` retry is toaster-loader-online).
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
	toast.dismiss();
	document.body.innerHTML = '';
});

const arrived = (target: Element) => target.querySelector('section[aria-live]') !== null;

// A toaster that failed to arrive is asked for again, so one failed fetch never silences the rest of the session.
describe('the lazy toaster after a failed fetch', () => {
	it('drops its own failure toast, waits, and is asked for again by the next toast, which it shows', async () => {
		const target = document.body.appendChild(document.createElement('div'));
		app = mount(Toaster, { target, props: {} });
		await vi.waitFor(() => expect(h.asked).toBe(1));
		await new Promise((resolve) => setTimeout(resolve, 20));
		flushSync();
		expect(arrived(target)).toBe(false);
		// nobody opened anything: no "Couldn't open that"
		expect(toast.getActiveToasts()).toEqual([]);
		// nothing new waits: it is not asked for again
		expect(h.asked).toBe(1);

		h.fail = false;
		toast.error("Couldn't save the lead");
		flushSync();
		await vi.waitFor(() => expect(arrived(target)).toBe(true));
		flushSync();
		expect(h.asked).toBe(2);
		expect(target.querySelector('[data-slot="toast-announcer"]')?.textContent).toBe(
			"Couldn't save the lead"
		);
	});
});
