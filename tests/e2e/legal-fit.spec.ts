import { expect, test, type Page } from './helpers/test';
import { listMockCalls } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import {
	expectScreenFits,
	expectScreenReachable,
	FIT_SCREENS,
	SHORT_SCREENS
} from './helpers/screens';

/**
 * The legal pages (production lane Task 8): `/privacy`, `/terms`, `/grievance` in the `(public)` group. Anyone reads
 * them, signed in or not; a signed-in reader keeps their session and cached data (`(auth)` would clear it). Terms is
 * the longest: from the screen-fit floor up the screen does not scroll and the document scrolls inside its own sheet,
 * to its end; below the floor the screen scrolls and every control is reachable.
 */

const TITLES = {
	'/privacy': 'Privacy policy',
	'/terms': 'Terms of service',
	'/grievance': 'Grievance officer'
} as const;

// the (app) layout's own server load reads the capabilities on every entry into (app): not a cached query
const LAYOUT_READS = new Set(['/api/v1/auth/me/capabilities']);

const heading = (page: Page, title: string) => page.getByRole('heading', { level: 1, name: title });

test.describe('legal pages', () => {
	test('legal pages are reachable signed out', async ({ page }) => {
		for (const [path, title] of Object.entries(TITLES)) {
			const res = await page.goto(path);
			expect(res?.status(), path).toBe(200);
			await expect(heading(page, title)).toBeVisible();
			await expect(page).toHaveURL(new RegExp(`${path}$`));
		}
		// linked from the sign-in shell
		await page.goto('/signin');
		await page
			.getByRole('navigation', { name: 'Legal' })
			.getByRole('link', { name: 'Terms of service' })
			.click();
		await expect(heading(page, 'Terms of service')).toBeVisible();
	});

	test('legal pages keep the signed-in session', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await page.waitForLoadState('networkidle');
		const before = (await listMockCalls()).length;
		const readsBefore = new Set(
			(await listMockCalls()).filter((c) => c.method === 'GET').map((c) => c.path)
		);
		expect(readsBefore.size, 'Home read something').toBeGreaterThan(0);

		// the app footer's link, a client-side navigation into (public), and back
		await page
			.getByRole('navigation', { name: 'Legal' })
			.getByRole('link', { name: 'Terms of service' })
			.click();
		await expect(heading(page, 'Terms of service')).toBeVisible();
		await page.goBack();
		await expect(page).toHaveURL(/\/home$/);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await page.waitForLoadState('networkidle');

		// the session is whole (no sign-in, no sign-out) and Home's cached reads were not asked again
		const after = (await listMockCalls()).slice(before);
		expect(after.filter((c) => /\/auth\/(login|logout)/.test(c.path))).toEqual([]);
		expect(
			after
				.filter((c) => c.method === 'GET' && readsBefore.has(c.path) && !LAYOUT_READS.has(c.path))
				.map((c) => c.path)
		).toEqual([]);
		const cookies = await page.context().cookies();
		expect(cookies.some((c) => c.name === 'lk_access')).toBe(true);
	});

	for (const screen of FIT_SCREENS) {
		test(`/terms at ${screen.name}: the screen does not scroll, the document scrolls to its end`, async ({
			page
		}) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await page.goto('/terms');
			const doc = page.locator('[data-legal-document="terms"]');
			await expectScreenFits(page, heading(page, 'Terms of service'));
			// the document is its own scroller, and its last section can be brought into view
			const scrolls = await doc.evaluate((el) => el.scrollHeight > el.clientHeight);
			expect(scrolls, 'Terms is longer than the room: it scrolls inside its sheet').toBe(true);
			const last = doc.getByRole('heading', { level: 2, name: 'Contact' });
			await last.scrollIntoViewIfNeeded();
			await expect(last).toBeInViewport();
			// the legal links under the sheet stay in sight
			await expect(
				page
					.getByRole('navigation', { name: 'Legal' })
					.getByRole('link', { name: 'Privacy policy' })
			).toBeInViewport();
		});
	}

	for (const screen of SHORT_SCREENS) {
		test(`/terms at ${screen.name}: below the floor the screen scrolls and every control is reachable`, async ({
			page
		}) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await page.goto('/terms');
			await expectScreenReachable(page, heading(page, 'Terms of service'));
		});
	}
});
