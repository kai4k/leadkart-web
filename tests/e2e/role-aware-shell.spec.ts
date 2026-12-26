import { expect, test } from './helpers/test';
import { HOME_GREETING, signInAsTier } from './helpers/sign-in';
import { resetMock, registerMock, registerMocks } from './helpers/mock';
import { fakeLoginResponse, TEST_TENANT_ID } from './helpers/fake-jwt';
import { DOCK_APP_KEYS } from './helpers/dock-apps';
import { fakePlatformStats } from '../support/fake/playwright';

/**
 * Tier-aware shell smoke tests + auth negative paths.
 *
 *   Positive:
 *     Platform tier  → Home (company counts); the dock has every app (Companies, People ...), Account in the user menu
 *     Tenant admin   → Home (the owner's campus); Team and Settings in the dock, no Companies
 *     Tenant user    → Home (nothing to show yet); Home and Settings only
 *   Negative:
 *     Invalid credentials surface a form error, no navigation
 *     Capabilities 500 shows the 503 error page and keeps the session
 *     Unauthenticated visit to (app)/* redirects to /signin?next=…
 *   Invariant:
 *     No tenant identifier in user-facing URL after sign-in
 */
test.describe('Role-aware shell — happy paths', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('Platform SuperAdmin sees the company counts + platform nav', async ({ page }) => {
		await registerMock({
			method: 'GET',
			path: '/api/v1/platform/stats',
			status: 200,
			body: fakePlatformStats()
		});

		await signInAsTier(page, { tier: 'platform-super' });

		await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
		await expect(page.getByText('Companies', { exact: true }).first()).toBeVisible();
		await expect(page.getByText('Active members')).toBeVisible();

		// the dock (the apps the viewer may open): Go gives a platform super user every catalogue name, so
		// every app is there, Settings last
		const dock = page.getByRole('navigation', { name: 'Apps' });
		await expect(dock.getByRole('link', { name: 'Companies' })).toBeVisible();
		await expect(dock.getByRole('link', { name: 'People' })).toBeVisible();
		await expect(dock.getByRole('link', { name: 'Settings' })).toBeVisible();
		await expect(dock.getByRole('link')).toHaveCount(DOCK_APP_KEYS.length);
		expect(await dock.getByRole('link').last().getAttribute('data-app')).toBe('settings');
		// Account is in the user menu now
		await page.getByRole('button', { name: 'User menu' }).click();
		await expect(page.getByRole('menuitem', { name: 'Account & Security' })).toBeVisible();
	});

	test("Tenant Admin sees the owner's Home + admin nav", async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });

		await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
		await expect(page.locator('[data-widget="campus"]')).toBeVisible();

		const dock = page.getByRole('navigation', { name: 'Apps' });
		await expect(dock.getByRole('link', { name: 'Settings' })).toBeVisible();
		await expect(dock.getByRole('link', { name: 'Team' })).toBeVisible();
		await expect(dock.getByRole('link', { name: 'Companies' })).toHaveCount(0);
		await expect(dock.getByRole('link', { name: 'People' })).toHaveCount(0);
	});

	test('Tenant User with no work sees an empty Home + minimal nav', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user' });

		await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
		await expect(page.getByText('Nothing to show yet')).toBeVisible();
		await expect(page.locator('[data-widget]')).toHaveCount(0);

		// a new member: Home, their own Tasks, Team (reports and reviews), Reports (targets) and Settings
		const dock = page.getByRole('navigation', { name: 'Apps' });
		await expect(dock.getByRole('link')).toHaveCount(5);
		await expect(dock.getByRole('link', { name: 'Tasks' })).toBeVisible();
		await expect(dock.getByRole('link', { name: 'Home' })).toBeVisible();
		await expect(dock.getByRole('link', { name: 'Reports' })).toHaveAttribute(
			'href',
			'/reports/activity-targets'
		);
		await expect(dock.getByRole('link', { name: 'Settings' })).toBeVisible();
		await expect(dock.getByRole('link', { name: 'Team' })).toBeVisible();
		await expect(dock.getByRole('link', { name: 'Companies' })).toHaveCount(0);
		await page.getByRole('button', { name: 'User menu' }).click();
		await expect(page.getByRole('menuitem', { name: 'Account & Security' })).toBeVisible();
	});

	test('First-paint capabilities: no skeleton, the dock renders immediately', async ({ page }) => {
		await signInAsTier(page, { tier: 'platform-super' });
		// the server's HTML itself: no client read can have filled it
		const html = await (await page.request.get('/home')).text();
		expect(html).toContain('data-app="companies"');
	});

	test('No tenant identifier in user-facing URL after sign-in', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		expect(page.url()).not.toContain(TEST_TENANT_ID);
		expect(page.url()).not.toContain('acme');
		expect(new URL(page.url()).pathname).toBe('/home');
	});
});

test.describe('Auth negative paths', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('invalid credentials: stays on /signin and shows error', async ({ page }) => {
		// Go returns 401 with ProblemDetails body
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/login',
			status: 401,
			body: { error: 'invalid_credentials', message: 'Invalid email or password' }
		});

		await page.goto('/signin');
		await page.getByRole('textbox', { name: /email/i }).fill('wrong@example.com');
		await page.getByRole('textbox', { name: /password/i }).fill('wrongpassword');
		await page.getByRole('button', { name: /sign in/i }).click();

		// Stays on /signin (URL unchanged)
		await expect(page).toHaveURL(/\/signin$/);
		// Error alert visible (svelte-i18n key auth.errors.invalidCredentials)
		await expect(page.getByRole('alert')).toBeVisible();
	});

	test('unauthenticated visit to (app)/home redirects to /signin?next=', async ({ page }) => {
		await page.goto('/home');
		await page.waitForURL(/\/signin\?next=%2Fhome/);
		await expect(page).toHaveURL(/\/signin\?next=%2Fhome/);
	});

	test('capabilities 500 from Go: a 503 error page, the session kept', async ({
		page,
		context
	}) => {
		// Login succeeds, capabilities then 500: a Go fault is not a lost session, so no bounce to sign-in
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/auth/login',
				status: 200,
				body: fakeLoginResponse()
			},
			{
				method: 'GET',
				path: '/api/v1/auth/me/capabilities',
				status: 500,
				body: { error: 'internal_error', message: 'something exploded' }
			}
		]);
		await page.goto('/signin');
		await page.getByRole('textbox', { name: /email/i }).fill('test@example.com');
		await page.getByRole('textbox', { name: /password/i }).fill('Test1234!');
		await page.getByRole('button', { name: /sign in/i }).click();
		await page.waitForURL(/\/home/);
		await expect(page.getByText('503').first()).toBeVisible();
		expect((await context.cookies()).map((c) => c.name)).toContain('lk_access');
	});
});
