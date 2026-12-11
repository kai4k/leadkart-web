import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { toast } from 'svelte-sonner';
import { LAZY_FAILED_TOAST } from '#lib/components/layout/LazyComponent.svelte';

// The toaster's chunk never arrives here (offline at start, and still offline).
const h = vi.hoisted(() => ({ asked: 0 }));
vi.mock('#lib/components/ui/sonner/sonner.svelte', () => {
	h.asked++;
	return Promise.reject(new TypeError('Failed to fetch dynamically imported module'));
});

import Toaster from '#lib/components/ui/sonner/ToasterLoader.svelte';

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (app) unmount(app);
	app = undefined;
	toast.dismiss();
	document.body.innerHTML = '';
});

// The lazy pieces share one failure toast (`LAZY_FAILED_TOAST`). The toaster's own failure posts none, so it never
// takes away another piece's: a sheet that closed because its chunk failed still says why once the toaster arrives
// (final review fix m-6).
describe("the lazy toaster's failure and another piece's", () => {
	it("a sheet's failure toast survives the toaster's retry failing", async () => {
		const target = document.body.appendChild(document.createElement('div'));
		app = mount(Toaster, { target, props: {} });
		await vi.waitFor(() => expect(h.asked).toBe(1));
		await new Promise((resolve) => setTimeout(resolve, 20));
		flushSync();
		expect(toast.getActiveToasts()).toEqual([]);

		// a sheet's chunk fails too: LazyComponent posts the shared toast, which wakes the toaster's retry
		toast.error("Couldn't open that. Check your connection and try again.", {
			id: LAZY_FAILED_TOAST
		});
		flushSync();
		await vi.waitFor(() => expect(h.asked).toBe(2));
		await new Promise((resolve) => setTimeout(resolve, 20));
		flushSync();

		expect(toast.getActiveToasts().map((t) => t.id)).toEqual([LAZY_FAILED_TOAST]);
		// and the retry does not loop on it
		expect(h.asked).toBe(2);
	});
});
