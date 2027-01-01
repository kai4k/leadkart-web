import { expect, test } from '../../e2e/helpers/servers';
import { signInForVisual } from './auth';
import { freezeAnimations } from './stability';
import { pageSettled } from '../../e2e/helpers/page-settled-waits';

/**
 * The visual fixtures' own guarantees.
 *
 * The freeze stylesheet is answered by a `page.route`. With the app's service worker in control of the page, the
 * full suite failed now and then in `addStyleTag` (the link's `error` Event): the routed request was aborted
 * (`net::ERR_ABORTED`) before any response, about one shot in a hundred under load. Routes and service workers do
 * not mix (Playwright docs, `serviceWorkers`), so the visual project blocks the worker (playwright.config.ts): no
 * shot depends on it, and the worker's own behaviour is the e2e suite's (private-caches.spec.ts).
 */
test.describe('the visual fixtures', () => {
	test('no service worker registers on a visual page', async ({ page }) => {
		await signInForVisual(page, { tier: 'tenant-admin' });
		const registered = await page.evaluate(async () => {
			// as the app registers it (SvelteKit's start script, on `load`)
			await navigator.serviceWorker.register('/service-worker.js', { type: 'module' });
			return (await navigator.serviceWorker.getRegistrations()).length;
		});
		expect(registered).toBe(0);
		expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
	});

	test('the freeze stylesheet loads on a signed-in page', async ({ page }) => {
		await signInForVisual(page, { tier: 'tenant-admin' });
		await page.goto('/settings/users');
		await pageSettled(page);
		await freezeAnimations(page);
		expect(
			await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)
		).toBe('none');
	});
});
