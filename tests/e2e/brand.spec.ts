import { expect, test } from './helpers/test';
import { resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { appOrigin } from './helpers/worker-ports';

/**
 * The approved logo is wired in: the head links icons that exist, the manifest lists the three
 * installable icons, the browser chrome is the Iris primary (one colour in the head and the manifest,
 * written by scripts/brand/generate-icons.mjs), and the in-app mark follows the chosen palette: the L
 * is the primary, the K the second piece.
 */

const HEX = /^#[0-9A-F]{6}$/;

test.describe('brand wiring', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the page head links icons that are served, and the theme colour is the Iris primary', async ({
		page
	}) => {
		const html = await (await page.request.get('/signin')).text();
		const hrefs = [
			...html.matchAll(/<link[^>]*rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)
		].map((m) => m[1]!);
		expect(hrefs.length).toBeGreaterThanOrEqual(4);
		for (const href of hrefs) {
			const res = await page.request.get(href);
			expect(res.status(), href).toBe(200);
		}
		expect(hrefs.some((h) => h.endsWith('.ico'))).toBe(true);
		expect(hrefs.some((h) => h.endsWith('.svg'))).toBe(true);
		expect(hrefs.some((h) => h.includes('apple-touch-icon'))).toBe(true);
		const theme = /<meta name="theme-color" content="([^"]+)"/.exec(html)?.[1];
		expect(theme).toMatch(HEX);
		const manifest = (await (await page.request.get('/manifest.webmanifest')).json()) as {
			theme_color: string;
		};
		expect(manifest.theme_color).toBe(theme);
		expect(html).toContain(`<meta name="msapplication-TileColor" content="${theme}"`);
		expect(html).toContain('name="twitter:card"');
	});

	// The tags live in src/app.html (PUBLIC_SITE_URL), so the client-rendered (auth) routes - the pages a shared link
	// lands on - carry them too, absolute, exactly once.
	test('the sign-in shell and server-rendered pages carry an absolute og:image and twitter:image and no og:url', async ({
		page
	}) => {
		for (const path of ['/signin', '/forgot-password', '/no-such-page-xyz']) {
			const html = await (await page.request.get(path)).text();
			// the worker's server runs with PUBLIC_SITE_URL = its own origin (helpers/servers.ts)
			expect(html, path).toContain(
				`<meta property="og:image" content="${appOrigin()}/og-image-light.png"`
			);
			expect(html, path).toContain(
				`<meta name="twitter:image" content="${appOrigin()}/og-image-light.png"`
			);
			expect(html, path).not.toContain('og:url'); // it would be the site root on every shared deep link
			expect(html, path).toContain('property="og:image:width"');
			expect(html.match(/property="og:image"/g), path).toHaveLength(1);
		}
		expect((await page.request.get('/og-image-light.png')).status()).toBe(200);
	});

	test('the manifest is valid JSON and lists the three icons, each served', async ({ page }) => {
		const res = await page.request.get('/manifest.webmanifest');
		expect(res.status()).toBe(200);
		const manifest = (await res.json()) as {
			theme_color: string;
			background_color: string;
			icons: Array<{ src: string; sizes: string; purpose?: string }>;
		};
		expect(manifest.theme_color).toMatch(HEX);
		expect(manifest.icons.map((i) => i.sizes).sort()).toEqual(['192x192', '512x512', '512x512']);
		expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
		for (const icon of manifest.icons)
			expect((await page.request.get(icon.src)).status(), icon.src).toBe(200);
	});

	test('the in-app mark (the brand pebble in the top bar) follows the palette chosen in Look and feel', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
		const mark = page.locator('header [data-brand-mark]');
		// the pebble is the palette's colour with a white L and a lighter K: the pebble's own fill moves with the palette
		const pebble = page.locator('header [data-app-pebble]').first();
		const fill = () => pebble.evaluate((el) => getComputedStyle(el).backgroundImage);
		const kFill = () =>
			mark
				.locator('svg path')
				.nth(1)
				.evaluate((el) => getComputedStyle(el).fill);
		const before = await fill();
		expect(before).not.toBe('none');
		// the K is a second tone, not the L's white again
		const capsuleBefore = await kFill();
		expect(capsuleBefore).not.toBe('none');
		expect(capsuleBefore).not.toBe(
			await mark
				.locator('svg path')
				.first()
				.evaluate((el) => getComputedStyle(el).fill)
		);

		await page.getByRole('button', { name: 'User menu' }).click();
		await page.getByRole('menuitemradio', { name: 'Ocean' }).click();
		await expect(page.locator('html')).toHaveAttribute('data-palette', 'ocean');
		await expect.poll(fill).not.toBe(before);
		await expect.poll(kFill).not.toBe(capsuleBefore);
	});
});
