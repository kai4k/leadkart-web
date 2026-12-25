import { createHash } from 'node:crypto';
import { expect, test } from './helpers/test';
import { listMockCalls, registerMock, resetMock } from './helpers/mock';
import { E2E_DEVICE_TOKEN } from './helpers/fake-jwt';
import { signInAsTier } from './helpers/sign-in';
import { currentFingerprint } from './helpers/scope-fingerprint';

/**
 * The known browser (gap audit F7; BFF_API_CHANGES 5ap): Go's `device_token` of a sign-in lives in an httpOnly cookie
 * per email, goes back to Go as `X-Device-Token` on the next sign-in of that email, and outlives the session.
 */
const EMAIL = 'test@example.com';
const NAME = `lk_device_${createHash('sha256').update(EMAIL).digest('hex').slice(0, 16)}`;

test.describe('the known browser', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the token is kept httpOnly, survives sign-out, and rides on the next sign-in of that email', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', email: EMAIL });
		const kept = (await context.cookies()).find((c) => c.name === NAME);
		expect(kept).toMatchObject({
			value: E2E_DEVICE_TOKEN,
			httpOnly: true,
			sameSite: 'Lax',
			path: '/'
		});
		// no script on the page can read it, and nothing of it is in the markup
		expect(await page.evaluate(() => document.cookie)).not.toContain('lk_device');
		expect(await page.content()).not.toContain(E2E_DEVICE_TOKEN);

		let logins = (await listMockCalls()).filter((c) => c.path === '/api/v1/auth/login');
		expect(logins).toHaveLength(1);
		expect(logins[0]['x-device-token']).toBeNull(); // a first sign-in: this browser had none

		await registerMock({ method: 'POST', path: '/api/v1/auth/logout', status: 204 });
		await page.getByRole('button', { name: 'User menu' }).click();
		await page.getByRole('menuitem', { name: /sign out/i }).click();
		await page.waitForURL(/\/signin/);
		expect((await context.cookies()).find((c) => c.name === NAME)?.value).toBe(E2E_DEVICE_TOKEN);

		await page.getByRole('textbox', { name: /email/i }).fill(EMAIL);
		await page.getByRole('textbox', { name: /password/i }).fill('Test1234!');
		await page.getByRole('button', { name: /sign in/i }).click();
		await page.waitForURL(/\/home$/);
		logins = (await listMockCalls()).filter((c) => c.path === '/api/v1/auth/login');
		expect(logins[1]['x-device-token']).toBe(E2E_DEVICE_TOKEN);
	});

	test('a browser-sent X-Device-Token never reaches Go', async ({ page, context }) => {
		await signInAsTier(page, { tier: 'tenant-admin', email: EMAIL });
		const fingerprint = await currentFingerprint(context);
		await page.evaluate(
			([scope]) =>
				// the body is read: an unread one keeps the request open and the fixture's settle waits out its limits
				fetch('/api/v1/auth/me/capabilities', {
					headers: { 'x-device-token': 'forged', 'x-lk-scope-context': scope }
				}).then((r) => r.arrayBuffer().then(() => undefined)),
			[fingerprint]
		);
		const calls = (await listMockCalls()).filter((c) => c.path === '/api/v1/auth/me/capabilities');
		expect(calls.length).toBeGreaterThan(0);
		expect(calls.every((c) => c['x-device-token'] === null)).toBe(true);
	});

	test('the locked sign-in names this browser, not the account', async ({ page }) => {
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/login',
			status: 423,
			headers: { 'retry-after': '120' },
			body: { error: 'account_locked', message: '' }
		});
		await page.goto('/signin');
		await page.getByRole('textbox', { name: /email/i }).fill('locked@example.com');
		await page.getByRole('textbox', { name: /password/i }).fill('Anything!');
		await page.getByRole('button', { name: /sign in/i }).click();
		const alert = page.getByRole('alert');
		await expect(alert).toContainText(
			'Too many wrong passwords for this address from this browser'
		);
		await expect(alert).toContainText("ask your company's admin to reset your password");
		await expect(alert).not.toContainText(/account locked/i);
	});
});
