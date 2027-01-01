import { expect, test } from './helpers/test';
import { HOME_GREETING, signInAsTier } from './helpers/sign-in';
import { resetMock } from './helpers/mock';
import { requestsAnswered } from './helpers/page-settled-waits';

/**
 * Server-side rendering must never share one user's data with another.
 *
 * The Node process renders every user's pages. A query cache shared across
 * requests would hand user A's capabilities (email, tier) to user B's SSR
 * HTML. User B's page is fetched as pure SSR (no JavaScript, no hydration
 * fetch) so only what the server rendered is inspected.
 */
const ALICE = 'alice.admin@example.com';
const BOB = 'bob.user@example.com';

test.describe('SSR isolation between users', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test("user B's server-rendered dashboard never contains user A's data", async ({ browser }) => {
		const contextA = await browser.newContext();
		const contextB = await browser.newContext();
		try {
			const pageA = await contextA.newPage();
			await signInAsTier(pageA, {
				tier: 'tenant-admin',
				permissions: ['tenant.admin'],
				email: ALICE
			});
			// A full SSR render of A's dashboard (sign-in may navigate client-side).
			const htmlA = await (await contextA.request.get('/home')).text();
			expect(htmlA).toContain(ALICE);

			// B signs in second; the mock now answers capabilities with B's identity.
			const pageB = await contextB.newPage();
			await signInAsTier(pageB, { tier: 'tenant-user', email: BOB });

			const respB = await contextB.request.get('/home');
			expect(respB.status()).toBe(200);
			const htmlB = await respB.text();
			expect(htmlB).not.toContain(ALICE);
			expect(htmlB).toContain(BOB);
			// B's own Home: the heading is rendered on the server from B's capabilities, not A's
			// the greeting follows the time of day (HOME_GREETING): "Good evening, Test" at night
			expect(htmlB).toMatch(/(Hello|Good (morning|afternoon|evening)), Test/);
		} finally {
			await contextA.close();
			await contextB.close();
		}
	});

	test('hydration keeps the server-rendered identity: no loading flash', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', email: BOB });
		// A fresh tab: only its own full load (SSR + hydration) is observed.
		const tab = await page.context().newPage();
		const capabilityFetches: string[] = [];
		tab.on('request', (r) => {
			// the page's own fetches: the service worker is blocked for every test (playwright.config.ts)
			if (r.url().endsWith('/api/v1/auth/me/capabilities')) {
				capabilityFetches.push(r.url());
			}
		});
		// the background refresh is held until the identity has been read: only the server-rendered data can show it
		let release!: () => void;
		const held = new Promise<void>((done) => (release = done));
		await tab.route('**/api/v1/auth/me/capabilities', async (route) => {
			await held;
			await route.continue();
		});
		await tab.goto('/home');
		await expect(tab.locator('html[data-hydrated="true"]')).toHaveCount(1);
		// The browser cache seeds from the SSR capabilities, so the identity is
		// there at once — never the em-dash placeholder of an empty query.
		await expect(tab.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
		// the shell's identity is the user menu's name (the email lives inside the closed menu since the Pebble shell)
		await expect(tab.getByRole('button', { name: 'User menu' })).toContainText('Bob');
		// At most the one deliberate background refresh (initialDataUpdatedAt: 0), shared by every observer.
		release();
		await requestsAnswered(tab);
		expect(capabilityFetches.length).toBeLessThanOrEqual(1);
	});
});
