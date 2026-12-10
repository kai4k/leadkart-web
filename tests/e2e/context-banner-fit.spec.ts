import { expect, test, type Page } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { enterAcme, pickCompany } from './helpers/enter-scope';
import { expectOpenRecordStays, SCREEN_SAMPLES, SHORT_SCREENS } from './helpers/screens';
import { fakeTenantDto } from './helpers/fake-jwt';
import { fakeImpersonationSession, FAKE_NOW } from '../support/fake/playwright';

/**
 * Screen fit under a context banner (owner rule: no screen scroll from 1280 x 768 up). The banner (impersonating,
 * or acting in a company) sits above main, so every one-sheet page under it gives the banner's row back from the
 * sheet's floor, not only the scope tree whose header the banner is. Companies with a company open is the case: a
 * one-sheet page reachable both while impersonating and while acting in a company (outside the scope tree).
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const COMPANIES = Array.from({ length: 30 }, (_, i) =>
	fakeTenantDto({
		id: U(i),
		slug: `company-${i}`,
		display_name: `Company ${i}`,
		legal_name: `Company ${i} Pvt Ltd`
	})
);
const companiesList = {
	method: 'GET' as const,
	path: '/api/v1/platform/tenants',
	status: 200,
	body: {
		tenants: COMPANIES,
		has_more: false,
		status_counts: { active: 30, suspended: 0, pending: 0 }
	}
};

/** The page settles with Companies open on a company, under the banner the case names. */
async function openCompanyUnder(page: Page, banner: string) {
	await page.goto('/operator/tenants');
	await expect(page.getByRole('region', { name: banner })).toBeVisible();
	await pickCompany(page, 'Company 3 ');
}

/** Signed in as LeadKart staff with a live impersonation session (its banner above every page). */
async function impersonating(page: Page) {
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: ['platform.tenants.view', 'platform.users.impersonate'],
		is_super_user: true
	});
	await registerMocks([
		companiesList,
		{
			method: 'GET',
			path: '/api/v1/platform/impersonation/sessions',
			status: 200,
			body: {
				sessions: [
					fakeImpersonationSession({
						session_id: U(90),
						tenant_display_name: 'Beta Meds',
						// the browser's clock is pinned at FAKE_NOW: the session is live for the next half hour
						expires_at: new Date(FAKE_NOW + 30 * 60_000).toISOString()
					})
				]
			}
		}
	]);
}

for (const screen of SCREEN_SAMPLES) {
	test.describe(`${screen.name}, a page under a context banner: ${screen.promise}`, () => {
		test.beforeEach(async ({ page }) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
		});

		test('impersonating: Companies, a company open', async ({ page }) => {
			await impersonating(page);
			await openCompanyUnder(page, 'Impersonation session');
			await screen.expectScreen(page, page.getByTestId('company-detail'));
		});

		test('acting in a company, outside the scope tree: Companies, a company open', async ({
			page
		}) => {
			await enterAcme(page, {}, screen.width, screen.height);
			await registerMocks([companiesList]);
			await openCompanyUnder(page, 'Tenant context');
			await screen.expectScreen(page, page.getByTestId('company-detail'));
		});
	});
}

/**
 * Below the floor the open record's pane sticks under the context banner, not under the screen's top: the banner's
 * own measured height is the sticky start, so a banner that wraps to two rows (a narrower window) moves it too.
 */
test.describe('below the floor, the open company under the banner', () => {
	const narrow = { name: '820 x 585', width: 820, height: SHORT_SCREENS[0].height };
	for (const screen of [SHORT_SCREENS[0], narrow])
		test(`${screen === narrow ? 'impersonating' : 'acting in a company'} at ${screen.name}: the open company stays in sight under the banner`, async ({
			page
		}) => {
			if (screen === narrow) {
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await impersonating(page);
				await openCompanyUnder(page, 'Impersonation session');
				// the case: the banner wraps past its one row here
				const banner = page.getByRole('region', { name: 'Impersonation session' });
				const [height, row] = await banner.evaluate((el) => [
					el.getBoundingClientRect().height,
					parseFloat(getComputedStyle(el).minBlockSize)
				]);
				expect(height, 'the banner wraps to a second row').toBeGreaterThan(row * 1.4);
			} else {
				await enterAcme(page, {}, screen.width, screen.height);
				await registerMocks([companiesList]);
				await openCompanyUnder(page, 'Tenant context');
			}
			await expectOpenRecordStays(page, page.getByTestId('company-detail'));
		});
});
