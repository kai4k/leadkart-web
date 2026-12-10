import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { toast } from 'svelte-sonner';

// the toaster itself (svelte-sonner's, with its icons) stands in as its live region
vi.mock('#lib/components/ui/sonner/sonner.svelte', async () => ({
	default: (await import('../stubs/ToasterStub.svelte')).default
}));

import Toaster from '#lib/components/ui/sonner/ToasterLoader.svelte';

// The toaster is fetched once the page has started. A toast posted before it arrives must still be heard: the
// announcer's live region is drawn with the page (the server's HTML), and reads the waiting toasts out on arrival.
// the chunk is in the module cache, as it is once fetched: the arrival is a microtask away
beforeAll(() => import('#lib/components/ui/sonner/sonner.svelte'));

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (app) unmount(app);
	app = undefined;
	toast.dismiss();
	document.body.innerHTML = '';
});

describe('the lazy toaster', () => {
	it('has its live region from the first render, before the toaster arrives', () => {
		const target = document.body.appendChild(document.createElement('div'));
		app = mount(Toaster, { target, props: {} });
		const region = target.querySelector('[data-slot="toast-announcer"]');
		expect(region?.getAttribute('aria-live')).toBe('polite');
		expect(region?.getAttribute('role')).toBe('status');
		expect(region?.textContent).toBe('');
	});

	it('reads out a toast posted before the toaster arrived', async () => {
		toast.error("Couldn't save the lead");
		const target = document.body.appendChild(document.createElement('div'));
		app = mount(Toaster, { target, props: {} });
		// the toaster has arrived when its own region is there
		await vi.waitFor(() => expect(target.querySelector('section[aria-live]')).not.toBeNull(), {
			timeout: 5000
		});
		flushSync();
		expect(target.querySelector('[data-slot="toast-announcer"]')?.textContent).toBe(
			"Couldn't save the lead"
		);
	});
});
