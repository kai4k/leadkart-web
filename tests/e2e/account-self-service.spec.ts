import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { expectCookiesGone } from './helpers/cookies';
import { resetMock, registerMock, listMockCalls } from './helpers/mock';
import { fake } from '../support/fake/playwright';
import {
	MeMfaResponse,
	RecoveryCodesResponse,
	StepUpResponse
} from '../../src/lib/api/generated/contract/auth.ts';
import { fakeAccessToken, fakeUserDto, TEST_MEMBERSHIP_ID } from './helpers/fake-jwt';

/**
 * Account self-service e2e — /settings/account/{profile,security,sessions,activity}
 *
 *   Positive:
 *     Security: change password form renders + happy path
 *     Sessions: list renders + revoke single + revoke others
 *
 *   Negative:
 *     Change password 401 (wrong current password): inline error
 *     Sessions list 500: error alert
 */

async function signInForAccount(page: Page) {
	await signInAsTier(page, { tier: 'tenant-user' });
	// signInAsTier already mocked GET /v1/users/:membershipId + /v1/auth/sessions
}

test.describe('Account security — change password', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	// Go: 204 and every session of the person is revoked, this one included (leadkart-go 44ff2b16
	// internal/identity/ports/http.go handleChangePassword; docs/BFF_API_CHANGES.md row 24). Owner's ruling:
	// after a password change the person signs in again.
	test('successful change: 204 → signed out, /signin says the password was changed, the new one signs in', async ({
		page,
		context
	}) => {
		await signInForAccount(page);
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/change-password',
			status: 204
		});
		await page.goto('/settings/account/security');
		await expect(
			page.getByText(/signed out of this company and sign in again with the new password/)
		).toBeVisible();
		await page.getByLabel(/current password/i).fill('OldP@ssw0rd!');
		await page
			.getByLabel(/new password/i)
			.first()
			.fill('N3wP@ssw0rd!');
		await page.getByLabel(/confirm/i).fill('N3wP@ssw0rd!');
		await page.getByRole('button', { name: /change password|update password/i }).click();

		await page.waitForURL(/\/signin$/, { timeout: 5000 });
		await expect(
			page.getByRole('status').filter({
				hasText: 'Your password was changed. Sign in with your new password.'
			})
		).toBeVisible();
		await expectCookiesGone(context, [
			'lk_access',
			'lk_refresh',
			'lk_csrf',
			'lk_mcp',
			'lk_signin_notice'
		]);
		const calls = await listMockCalls();
		expect(calls.filter((c) => c.path === '/api/v1/auth/change-password')).toHaveLength(1);
		expect(calls.filter((c) => c.path === '/api/v1/auth/refresh')).toHaveLength(0);

		// the app is closed to this browser until the person signs in again
		await page.goto('/home');
		await expect(page).toHaveURL(/\/signin\?next=%2Fhome$/);
		await expect(page.getByText('Your password was changed.')).toHaveCount(0);

		await page.getByRole('textbox', { name: /email/i }).fill('test@example.com');
		await page.getByRole('textbox', { name: /password/i }).fill('N3wP@ssw0rd!');
		await page.getByRole('button', { name: /sign in/i }).click();
		await page.waitForURL(/\/home$/);
	});

	test('401 wrong current password: error surface', async ({ page }) => {
		await signInForAccount(page);
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/change-password',
			status: 401,
			body: { error: 'incorrect_current_password', message: '' }
		});
		await page.goto('/settings/account/security');
		await page.getByLabel(/current password/i).fill('WrongOldP@ssw0rd!');
		await page
			.getByLabel(/new password/i)
			.first()
			.fill('N3wP@ssw0rd!');
		await page.getByLabel(/confirm/i).fill('N3wP@ssw0rd!');
		await page.getByRole('button', { name: /change password|update password/i }).click();

		// Go's incorrect_current_password lands on the current-password field.
		await expect(page.getByText("That doesn't match your current password.")).toBeVisible({
			timeout: 5000
		});
	});

	test('wrong current password is not treated as expiry: 1 change call, 0 refresh calls', async ({
		page
	}) => {
		await signInForAccount(page);
		// Go's credential-failure 401: no WWW-Authenticate header.
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/change-password',
			status: 401,
			body: { error: 'incorrect_current_password' }
		});
		await page.goto('/settings/account/security');
		await page.getByLabel(/current password/i).fill('WrongOldP@ssw0rd!');
		await page
			.getByLabel(/new password/i)
			.first()
			.fill('N3wP@ssw0rd!');
		await page.getByLabel(/confirm/i).fill('N3wP@ssw0rd!');
		await page.getByRole('button', { name: /change password|update password/i }).click();

		await expect(page.getByText("That doesn't match your current password.")).toBeVisible();
		const calls = await listMockCalls();
		expect(calls.filter((c) => c.path === '/api/v1/auth/change-password')).toHaveLength(1);
		expect(calls.filter((c) => c.path === '/api/v1/auth/refresh')).toHaveLength(0);
	});
});

test.describe('Account sessions', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('sessions list renders the current device', async ({ page }) => {
		await signInForAccount(page);
		await page.goto('/settings/account/sessions');
		// The session list shows device labels — the signed-in session is 'Test Browser' (the sign-in's own)
		await expect(page.getByText(/test browser/i)).toBeVisible();
	});
});

// lane OW: the member's own mobile is kept, but only a number their admin sets assigns customers to them
test.describe('Account profile: the member’s own mobile', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('shows the number, says who sets the one customers follow, and saves it tidied to +91', async ({
		page
	}) => {
		const profile = fakeUserDto({
			membership_id: TEST_MEMBERSHIP_ID,
			designation: 'MR',
			department: 'Sales',
			mobile: '+919876500001'
		});
		await signInAsTier(page, { tier: 'tenant-user' });
		await registerMock({
			method: 'GET',
			path: `/api/v1/users/${TEST_MEMBERSHIP_ID}`,
			status: 200,
			body: profile
		});
		await registerMock({
			method: 'PATCH',
			path: `/api/v1/users/${TEST_MEMBERSHIP_ID}/profile`,
			status: 200,
			body: { ...profile, mobile: '+919876500002' }
		});
		await page.goto('/settings/account/profile');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const mobile = page.getByLabel('Mobile');
		await expect(mobile).toHaveValue('+919876500001');
		await expect(mobile).toHaveAttribute('type', 'tel');
		await expect(
			page.getByText('Your admin sets the number customers are assigned by.')
		).toBeVisible();

		await mobile.fill('98765 00002');
		await mobile.blur();
		await page.locator('#profile-form').getByRole('button', { name: 'Save changes' }).click();
		await expect
			.poll(async () =>
				(await listMockCalls())
					.filter((c) => c.method === 'PATCH')
					.map((c) => JSON.parse(c.body).mobile)
			)
			.toEqual(['+919876500002']);
	});
});

test.describe('Account security — two-step sign-in', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('codes left, then a new set after confirming with a code', async ({ page }) => {
		await signInForAccount(page);
		await registerMock({
			method: 'GET',
			path: '/api/v1/auth/me/mfa',
			status: 200,
			body: fake(MeMfaResponse, {
				required: true,
				enrolled: true,
				confirmed_at: '2026-11-02T09:30:00Z',
				recovery_codes_left: 2
			})
		});
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/step-up',
			status: 200,
			body: fake(StepUpResponse, {
				access_token: fakeAccessToken(),
				access_token_expires_at: new Date(Date.now() + 900_000).toISOString()
			})
		});
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/me/mfa/recovery-codes',
			status: 200,
			body: fake(RecoveryCodesResponse, {
				recovery_codes: Array.from({ length: 10 }, (_, i) => `aaaaa-bbbb${'234567abcd'[i]}`)
			})
		});

		await page.goto('/settings/account/security');
		await expect(page.getByText('2 recovery codes left')).toBeVisible();
		await page.getByRole('button', { name: 'New recovery codes' }).click();
		const dialog = page.getByRole('dialog', { name: 'New recovery codes' });
		await dialog.getByRole('textbox').fill('123456');
		await dialog.getByRole('button', { name: 'Make new codes' }).click();
		await expect(
			dialog.getByRole('list', { name: 'Recovery codes' }).getByRole('listitem')
		).toHaveCount(10);
	});
});
