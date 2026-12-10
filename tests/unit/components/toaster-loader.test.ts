import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

	describe('the announced text', () => {
		const region = (target: Element) => target.querySelector('[data-slot="toast-announcer"]');
		async function arrive(target: Element) {
			await vi.advanceTimersByTimeAsync(0);
			expect(target.querySelector('section[aria-live]')).not.toBeNull();
			flushSync();
		}
		beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
		afterEach(() => vi.useRealTimers());

		it('is cleared once it has been heard, the region staying', async () => {
			toast.error('Waiting toast');
			const target = document.body.appendChild(document.createElement('div'));
			app = mount(Toaster, { target, props: {} });
			await arrive(target);
			expect(region(target)?.textContent).toBe('Waiting toast');
			await vi.advanceTimersByTimeAsync(6999);
			expect(region(target)?.textContent).toBe('Waiting toast');
			await vi.advanceTimersByTimeAsync(1);
			flushSync();
			expect(region(target)?.textContent).toBe('');
			expect(region(target)?.getAttribute('role')).toBe('status');
		});

		it('does not copy a toast posted after the toaster arrived', async () => {
			const target = document.body.appendChild(document.createElement('div'));
			app = mount(Toaster, { target, props: {} });
			await arrive(target);
			toast.error('Later toast');
			flushSync();
			await vi.advanceTimersByTimeAsync(10000);
			expect(region(target)?.textContent).toBe('');
		});
	});
});
