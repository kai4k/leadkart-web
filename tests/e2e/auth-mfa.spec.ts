import { expect, test, type Page } from './helpers/test';
import { MfaEnrolmentConfirmationResponse } from '../../src/lib/api/generated/contract/auth.ts';
import { fake } from '../support/fake/playwright.ts';
import { ACME, BETA, CHOICE_TOKEN, companyList } from './helpers/company-choice';
import { expectCookiesGone } from './helpers/cookies';
import { fakeLoginResponse } from './helpers/fake-jwt';
import {
	enrolmentSecret,
	MFA_TOKEN,
	mfaRequired,
	RECOVERY_CODES,
	MFA_SECRET,
	parkMfaChallenge
} from './helpers/mfa';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { FIT_SCREENS } from './helpers/screens';
import { landOnHome, registerSessionMocks } from './helpers/sign-in';

/**
 * The staff second factor at sign-in: after a right password Go answers 403 mfa_required (or
 * mfa_enrolment_required) and opens no session until the code is answered. The challenge stays in an httpOnly
 * cookie. Needs `npm run build` first.
 */

const STAFF = { tier: 'platform-staff' as const };

async function signInWithPassword(page: Page) {
	await page.goto('/signin');
	await page.getByRole('textbox', { name: /email/i }).fill('test@example.com');
	await page.getByRole('textbox', { name: /password/i }).fill('Right.Password.1!');
	await page.getByRole('button', { name: /^sign in$/i }).click();
}

const callTo = async (path: string) =>
	(await listMockCalls()).find((c) => c.method === 'POST' && c.path === path);

test.describe('two-step sign-in', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('staff signs in with a code', async ({ page, context }) => {
		await registerSessionMocks(page, STAFF);
		await registerMocks([
			mfaRequired(),
			{ method: 'POST', path: '/api/v1/auth/login/mfa', status: 200, body: fakeLoginResponse({}) }
		]);
		await signInWithPassword(page);
		await page.waitForURL(/\/signin\/verify/);
		// the challenge is the server's: no script on the page can read it
		expect(await page.evaluate(() => document.cookie)).not.toContain('lk_mfa');
		await page.getByRole('textbox', { name: /6-digit code/i }).fill('123456');
		await page.getByRole('button', { name: 'Verify', exact: true }).click();
		await landOnHome(page);
		const call = await callTo('/api/v1/auth/login/mfa');
		expect(JSON.parse(call!.body)).toEqual({ mfa_token: MFA_TOKEN, code: '123456' });
		await expectCookiesGone(context, ['lk_mfa']);
	});

	test('staff enrols, sees ten codes, then chooses a company', async ({ page }) => {
		await registerSessionMocks(page, { ...STAFF, membership_id: BETA.membership_id });
		await registerMocks([
			mfaRequired('mfa_enrolment_required'),
			enrolmentSecret(),
			companyList(),
			{
				method: 'POST',
				path: '/api/v1/auth/login/mfa/enrolment/confirmation',
				status: 200,
				body: fake(MfaEnrolmentConfirmationResponse, {
					recovery_codes: RECOVERY_CODES,
					session: undefined,
					company_choice: {
						company_choice_token: CHOICE_TOKEN,
						companies: [ACME, BETA],
						expires_at: new Date(Date.now() + 300_000).toISOString()
					}
				})
			},
			{
				method: 'POST',
				path: '/api/v1/auth/login/company',
				status: 200,
				body: fakeLoginResponse({ membership_id: BETA.membership_id })
			}
		]);
		await signInWithPassword(page);
		await page.waitForURL(/\/signin\/setup/);
		await expect(page.getByRole('img', { name: /QR code/i })).toBeVisible();
		await expect(page.getByTestId('mfa-secret')).toContainText(MFA_SECRET.slice(0, 4));
		await page.getByRole('textbox', { name: /6-digit code/i }).fill('123456');
		await page.getByRole('button', { name: 'Turn on two-step sign-in' }).click();
		for (const code of RECOVERY_CODES) await expect(page.getByText(code)).toBeVisible();
		await page.getByRole('link', { name: /saved/i }).click();
		await page.waitForURL(/\/choose-company/);
		await page.getByRole('button', { name: 'Beta Labs' }).click();
		await landOnHome(page);
	});

	// the tallest of the auth screens (QR, key and code): the fit promise from 1280 x 768 up
	for (const screen of FIT_SCREENS) {
		test(`setup fits ${screen.name}: no document scroll`, async ({ page, context }) => {
			await parkMfaChallenge(context);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await page.goto('/signin/setup');
			await expect(page.getByRole('button', { name: 'Turn on two-step sign-in' })).toBeVisible();
			expect(
				await page.evaluate(() => {
					const root = document.scrollingElement!;
					return root.scrollHeight - root.clientHeight;
				})
			).toBeLessThanOrEqual(0);
		});
	}
});
