import { expect, test } from './helpers/test';

/**
 * Browser error reports reach the BFF from a signed-out page (review prodweb-A-bff I4): there is no `lk_csrf` cookie
 * before sign-in, so the intake trusts the browser's same-origin word instead. An uncaught error on /signin is one
 * report, answered 204.
 */
test.describe('browser error reports', () => {
	test('a signed-out page reports an uncaught error (204)', async ({ page }) => {
		await page.goto('/signin');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const report = page.waitForResponse(
			(res) => new URL(res.url()).pathname === '/api/client-errors'
		);
		// a real uncaught error: one thrown by an event listener (a timer would run inside the fixedClock's fake
		// clock, which catches what its callbacks throw, so the window never sees it)
		await page.evaluate(() => {
			const probe = document.createElement('button');
			probe.addEventListener('click', () => {
				throw new Error('e2e probe: a signed-out page breaks');
			});
			document.body.append(probe);
			probe.click();
			probe.remove();
		});
		const answer = await report;
		expect(answer.request().method()).toBe('POST');
		expect(answer.status()).toBe(204);
	});
});
