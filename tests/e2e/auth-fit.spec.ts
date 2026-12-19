import { expect, test, type BrowserContext, type Page } from './helpers/test';
import { parkCompanyChoice } from './helpers/company-choice';
import { parkMfaChallenge } from './helpers/mfa';
import { resetMock } from './helpers/mock';
import { FIT_SCREENS, SHORT_SCREENS } from './helpers/screens';

/**
 * The auth frame fits the screen (owner rule, 2026-12-10): at any viewport from 1280 x 768 up, an auth page has no
 * document scroll and its whole card is inside the viewport; below that, vertical scroll is fine but nothing
 * scrolls sideways, nothing is clipped, and every control can be reached by scrolling.
 *
 * Every page that sits in `AuthShell` and needs no token is covered, and the company picker (ADR 0079) with a choice
 * parked (two companies, as after the password). (`/must-change-password` is a signed-in page on
 * the app shell, not this frame.) The animations are off so the card is measured where it rests.
 */

const ROUTES: ReadonlyArray<{
	name: string;
	path: string;
	setup?: (context: BrowserContext) => Promise<void>;
}> = [
	{ name: 'signin', path: '/signin' },
	{ name: 'choose-company', path: '/choose-company', setup: parkCompanyChoice },
	{ name: 'signin/verify', path: '/signin/verify', setup: parkMfaChallenge }
];

/** Below the promise: widths and heights the frame still has to survive, with vertical scroll allowed. */
const BELOW = [
	...SHORT_SCREENS,
	{ name: '1366 x 633 (768p laptop)', width: 1366, height: 633 },
	{ name: '640 x 360 (1280 x 720 at 200% zoom)', width: 640, height: 360 },
	{ name: '768 x 1024', width: 768, height: 1024 },
	{ name: '390 x 844', width: 390, height: 844 },
	{ name: '360 x 640', width: 360, height: 640 }
] as const;

async function open(page: Page, route: (typeof ROUTES)[number]) {
	await route.setup?.(page.context());
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto(route.path);
	await expect(page.locator('.lk-auth-card')).toBeVisible();
}

for (const route of ROUTES) {
	test.describe(`${route.name}: fits from 1280 x 768 up`, () => {
		test.beforeEach(async () => {
			await resetMock();
		});

		for (const screen of FIT_SCREENS) {
			test(`${screen.name}: no document scroll, the whole card is in view`, async ({ page }) => {
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await open(page, route);
				const m = await page.evaluate(() => {
					const root = document.scrollingElement!;
					const r = document.querySelector('.lk-auth-card')!.getBoundingClientRect();
					return {
						scroll: root.scrollHeight,
						client: root.clientHeight,
						top: r.top,
						bottom: r.bottom,
						inline: root.scrollWidth - root.clientWidth
					};
				});
				expect(m.scroll, 'document scrollHeight').toBeLessThanOrEqual(m.client);
				expect(m.inline, 'no sideways scroll').toBeLessThanOrEqual(0);
				expect(m.top, 'card top is in view').toBeGreaterThanOrEqual(0);
				expect(m.bottom, 'card bottom is in view').toBeLessThanOrEqual(m.client);
			});
		}
	});

	test.describe(`${route.name}: below the promise`, () => {
		test.beforeEach(async () => {
			await resetMock();
		});

		for (const screen of BELOW) {
			test(`${screen.name}: no sideways scroll, nothing clipped, every control reachable`, async ({
				page
			}) => {
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await open(page, route);
				const m = await page.evaluate(() => {
					const root = document.scrollingElement!;
					const card = document.querySelector('.lk-auth-card')!.getBoundingClientRect();
					return {
						inline: root.scrollWidth - root.clientWidth,
						left: card.left,
						right: card.right,
						client: root.clientWidth
					};
				});
				expect(m.inline, 'no sideways scroll').toBeLessThanOrEqual(0);
				expect(m.left, 'card starts inside the viewport').toBeGreaterThanOrEqual(0);
				expect(m.right, 'card ends inside the viewport').toBeLessThanOrEqual(m.client);

				const controls = page.locator('.lk-auth-card').locator('input, button, a[href]');
				const n = await controls.count();
				for (let i = 0; i < n; i++) {
					const c = controls.nth(i);
					if (!(await c.isVisible())) continue;
					await c.scrollIntoViewIfNeeded();
					const b = (await c.boundingBox())!;
					const vp = page.viewportSize()!;
					expect(b.x, `control ${i} starts inside`).toBeGreaterThanOrEqual(0);
					expect(b.x + b.width, `control ${i} ends inside`).toBeLessThanOrEqual(vp.width);
					expect(b.y, `control ${i} reachable (top)`).toBeGreaterThanOrEqual(0);
					expect(b.y + b.height, `control ${i} reachable (bottom)`).toBeLessThanOrEqual(vp.height);
				}
			});
		}
	});
}
