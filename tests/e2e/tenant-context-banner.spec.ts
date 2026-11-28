import { expect, test, type Page } from './helpers/test';
import { resetMock } from './helpers/mock';
import { enterAcme } from './helpers/enter-scope';

/**
 * An operator acting inside a company sees the "Tenant context" banner with the Exit control on every
 * shell variant: it names the company, is not covered by the top bar, the dock or the tab bar, Tab reaches
 * Exit, and Exit from any page lands on /operator/tenants with no banner left. The variant is set through
 * the `lk_ui` cookie (dock position, auto-hide), so the server writes it onto <html>.
 */

const region = (page: Page) => page.getByRole('region', { name: 'Tenant context' });

/** The banner is in view, named, and neither under the top bar nor under the dock. */
async function expectPlaced(page: Page) {
	// the page keeps exactly one <h1> under the layout's header (the Team list is an h2 here)
	await expect(page.locator('h1')).toHaveCount(1);
	// the skip link's target is named by that heading (FA-M6)
	await expect(page.locator('main#main-content')).toHaveAccessibleName('Acme Pharma');
	const banner = region(page);
	await expect(banner).toBeVisible();
	await expect(banner).toContainText('Acme Pharma');
	const b = (await banner.boundingBox())!;
	const t = (await page.locator('[data-shell="topbar"]').boundingBox())!;
	expect(b.y, 'the banner must not sit under the topbar').toBeGreaterThanOrEqual(t.y + t.height);
	for (const part of ['dock', 'tabbar']) {
		const el = page
			.locator(`[data-shell="${part}"] ${part === 'dock' ? 'nav' : ''}`.trim())
			.first();
		if (!(await el.isVisible())) continue;
		const d = (await el.boundingBox())!;
		const overlaps =
			b.x < d.x + d.width && b.x + b.width > d.x && b.y < d.y + d.height && b.y + b.height > d.y;
		expect(overlaps, `the banner must not sit under the ${part}`).toBe(false);
	}
	const exit = banner.getByRole('button', { name: 'Exit context' });
	await expect(exit).toBeVisible();
	const e = (await exit.boundingBox())!;
	expect(e.x).toBeGreaterThanOrEqual(0);
	expect(e.x + e.width).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1);
}

async function tabToExit(page: Page) {
	await page.locator('body').click({ position: { x: 1, y: 1 } });
	for (let i = 0; i < 60; i++) {
		await page.keyboard.press('Tab');
		const hit = await page.evaluate(
			() =>
				document.activeElement?.tagName === 'BUTTON' &&
				document.activeElement.closest('[data-shell="banner"]') !== null &&
				(document.activeElement.textContent ?? '').trim() === 'Exit context'
		);
		if (hit) return;
	}
	throw new Error('Tab never reached the Exit control');
}

const VARIANTS: Array<{ name: string; extra: Record<string, string>; width: number }> = [
	// every dock position x auto-hide at desktop width (plan review focus 4)
	{ name: 'bottom dock', extra: { dock: 'bottom' }, width: 1280 },
	{ name: 'side dock', extra: { dock: 'side' }, width: 1280 },
	{ name: 'bottom dock, hidden', extra: { dock: 'bottom', autoHideDock: 'on' }, width: 1280 },
	{ name: 'side dock, hidden', extra: { dock: 'side', autoHideDock: 'on' }, width: 1280 },
	{ name: 'compact density, dark', extra: { mode: 'dark', density: 'compact' }, width: 1280 },
	{ name: 'a short screen (1093 x 614)', extra: {}, width: 1093 },
	{ name: 'mobile 390', extra: {}, width: 390 },
	{ name: 'mobile 390, side dock setting', extra: { dock: 'side' }, width: 390 }
];

test.describe('tenant context banner on every shell variant', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	// the banner is a safety signal and stays opaque on every layout: the whole matrix runs on the glass
	// materials and on Solid (plan GD12), and it never takes a material itself
	for (const transparency of ['glass', 'off'])
		for (const v of VARIANTS) {
			test(`${v.name} (transparency ${transparency}): named, placed, reachable by Tab; Exit lands on the tenants list`, async ({
				page
			}) => {
				await enterAcme(page, { ...v.extra, transparency }, v.width, v.width === 1093 ? 614 : 800);
				await expectPlaced(page);
				expect(
					await page
						.locator('[data-shell="banner"]')
						.first()
						.evaluate((el) => getComputedStyle(el).backdropFilter),
					'the banner takes no material'
				).toBe('none');

				// the second page of the tree, a list: still there
				await page.goto('/operator/scope/members');
				await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
				await expectPlaced(page);

				await tabToExit(page);
				await page.keyboard.press('Enter');
				await page.waitForURL(/\/operator\/tenants$/);
				await expect(region(page)).toHaveCount(0);
			});
		}

	test('rtl: the banner is still placed and Exit is still reachable', async ({ page }) => {
		await enterAcme(page, {}, 1280);
		await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
		await expectPlaced(page);
		await tabToExit(page);
	});

	test('the banner stays at the top of the screen, under the bar, while the page scrolls', async ({
		page
	}) => {
		await enterAcme(page, {}, 1280);
		await page.evaluate(() => {
			const filler = document.createElement('div');
			filler.style.height = '3000px';
			// the scope pages are one fitted sheet (main hands its room down and shrinks its children): the filler
			// keeps its own height, so the screen really scrolls under the banner
			filler.style.flex = 'none';
			document.querySelector('#main-content')!.append(filler);
		});
		const screen = page.locator('[data-shell="screen"]');
		await screen.evaluate((el) => el.scrollTo(0, 1500));
		await expect.poll(() => screen.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
		await expectPlaced(page);
		const b = (await region(page).boundingBox())!;
		const s = (await screen.boundingBox())!;
		const t = (await page.locator('[data-shell="topbar"]').boundingBox())!;
		// stuck inside the clip (never above its edge, which is the bar's bottom edge) within one gutter of it
		expect(b.y).toBeGreaterThanOrEqual(t.y + t.height);
		expect(b.y - s.y).toBeLessThanOrEqual(24);
	});

	test('with no context there is no banner', async ({ page }) => {
		await enterAcme(page, {}, 1280);
		await region(page).getByRole('button', { name: 'Exit context' }).click();
		await page.waitForURL(/\/operator\/tenants$/);
		await expect(region(page)).toHaveCount(0);
		await expect(page.locator('[data-shell="banner"]')).toHaveCount(0);
	});
});
