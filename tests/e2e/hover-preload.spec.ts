import { expect, test } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';

/**
 * app.html preloads data on tap and code on hover: the mouse moving over a link (every Playwright click
 * does that) must not run the server load of a page nobody asked for, whose Go calls no spec registered.
 */
test('hovering the Leads link asks for no page data; pressing it does', async ({ page }) => {
	await page.clock.install();
	const asked: string[] = [];
	page.on('request', (r) => {
		if (/\/leads\b.*__data\.json/.test(r.url())) asked.push(r.url());
	});
	await signInAsTier(page, { tier: 'tenant-admin', permissions: ['crm.leads.read'] });
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();

	await page.getByRole('link', { name: 'Leads' }).first().hover();
	// past the rest SvelteKit waits for before it takes a pointer as hovering
	await page.clock.runFor(100);
	await page.evaluate(() => 0);
	expect(asked).toEqual([]);

	// the press is what preloads: it also proves the listener above sees such a request
	await page.mouse.down();
	await expect.poll(() => asked.length).toBe(1);
});
