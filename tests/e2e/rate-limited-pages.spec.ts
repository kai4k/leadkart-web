import { expect, test } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { registerMock, resetMock } from './helpers/mock';
import { fakeTenantDto, TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';

/**
 * Go limits every signed-in member (10 requests a second, burst 60) and answers 429 with `Retry-After`. When a page's
 * server-side load meets that limit the page is the app's own 429 with Go's wait: "Too many requests. Try again in N
 * seconds.", the response carrying `Retry-After`. Never "Error 503" (nothing is broken) and never a sign-in bounce.
 * When a form action's own Go read meets it, the form stays with what was typed and says to wait.
 */
const rateLimited = (seconds: number) =>
	({
		status: 429,
		headers: { 'retry-after': String(seconds) },
		body: { error: 'rate_limited', message: 'rate limit exceeded' }
	}) as const;

test.describe('a page whose server-side load Go rate-limits', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('capabilities (every signed-in page): the 429 page with the wait, not Error 503', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({ method: 'GET', path: '/api/v1/auth/me/capabilities', ...rateLimited(7) });

		const response = await page.goto('/home');
		expect(response?.status()).toBe(429);
		expect(response?.headers()['retry-after']).toBe('7');
		await expect(page.getByRole('heading', { level: 1, name: 'Too many requests' })).toBeVisible();
		await expect(page.getByText('Too many requests. Try again in 7 seconds.')).toBeVisible();
		await expect(page.getByText(/Error 503|Error 429/)).toHaveCount(0);
		await expect(page).toHaveURL(/\/home$/);
	});

	test('the company settings (GET /tenants/{id}): the 429 page with the wait', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['identity.tenants.update'] });
		await registerMock({
			method: 'GET',
			path: `/api/v1/tenants/${TEST_TENANT_ID}`,
			...rateLimited(4)
		});

		const response = await page.goto('/settings/tenant/profile');
		expect(response?.status()).toBe(429);
		expect(response?.headers()['retry-after']).toBe('4');
		await expect(page.getByRole('heading', { level: 1, name: 'Too many requests' })).toBeVisible();
		await expect(page.getByText('Too many requests. Try again in 4 seconds.')).toBeVisible();
		await expect(page.getByText(/Error 503|Error 429/)).toHaveCount(0);
	});

	// the third server-side read: never a silent bounce to Home, where the person retries into the same answer
	test('the account profile (GET /users/{id}): the 429 page with the wait, not a bounce to Home', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({
			method: 'GET',
			path: `/api/v1/users/${TEST_MEMBERSHIP_ID}`,
			...rateLimited(5)
		});

		const response = await page.goto('/settings/account/profile');
		expect(response?.status()).toBe(429);
		expect(response?.headers()['retry-after']).toBe('5');
		// the error renders in the account frame: its section title, under the area's one <h1>; never the frame's skeleton
		await expect(page.getByRole('heading', { name: 'Too many requests' })).toBeVisible();
		await expect(page.getByText('Too many requests. Try again in 5 seconds.')).toBeVisible();
		await expect(page.getByText('Loading account settings')).toHaveCount(0);
		await expect(page).toHaveURL(/\/settings\/account\/profile$/);
	});
});

test.describe('a form action whose permission read Go rate-limits', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	// the action reads the capabilities before it writes: Go's 429 there keeps the form and what was typed
	test('the company profile save: the form stays, with the typed value and the rate-limited line', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.tenants.update']
		});
		await registerMock({
			method: 'GET',
			path: `/api/v1/tenants/${TEST_TENANT_ID}`,
			status: 200,
			body: fakeTenantDto({ id: TEST_TENANT_ID, slug: 'acme', display_name: 'Acme' })
		});
		await page.goto('/settings/tenant/profile');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const displayName = page.getByLabel(/display name/i);
		await displayName.fill('Typed while limited');

		await registerMock({ method: 'GET', path: '/api/v1/auth/me/capabilities', ...rateLimited(6) });
		await page.getByRole('button', { name: 'Save changes' }).click();

		await expect(page.getByText('Too many attempts. Wait a moment and try again.')).toBeVisible();
		await expect(displayName).toHaveValue('Typed while limited');
		await expect(page.getByRole('heading', { level: 1, name: 'Too many requests' })).toHaveCount(0);
		await expect(page).toHaveURL(/\/settings\/tenant\/profile$/);
	});
});
