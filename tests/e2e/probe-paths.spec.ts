import { expect, test } from './helpers/test';
import { listMockCalls, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';

/**
 * Final review D-M11: a path no page owns that looks like a file (`/apple-touch-icon-precomposed.png`, a source map,
 * a stale chunk) or sits under `/.well-known/` is a plain 404 from the hooks. A signed-in browser's probe used to run
 * the (app) layout (a Go capabilities call) and render the whole shell for it. An unknown APP path still renders the
 * signed-in not-found page inside the shell, and `robots.txt` is a real file.
 */
test.describe('Probe paths', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('a signed-in probe is a plain 404 with no Go call; robots.txt is served; an unknown app path keeps the shell 404', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await page.goto('/dashboard');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page.waitForLoadState('networkidle');
		const before = (await listMockCalls()).length;

		for (const path of [
			'/apple-touch-icon-precomposed.png',
			'/.well-known/appspecific/com.chrome.devtools.json',
			'/_stale/chunk-old.js.map'
		]) {
			const res = await page.request.get(path);
			expect(res.status(), path).toBe(404);
			expect(res.headers()['content-type'], path).toContain('text/plain');
			expect(await res.text(), path).toBe('Not Found');
		}
		expect(await listMockCalls(), 'no probe reached Go').toHaveLength(before);

		const robots = await page.request.get('/robots.txt');
		expect(robots.status()).toBe(200);
		expect(await robots.text()).toContain('User-agent: *');

		const unknown = await page.goto('/no-such-app');
		expect(unknown?.status()).toBe(404);
		await expect(page.locator('[data-shell="desk"]')).toBeAttached();
	});
});
