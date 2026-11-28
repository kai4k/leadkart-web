import { expect, test, type Page } from './helpers/test';
import { registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { enterAcme, pickCompany } from './helpers/enter-scope';
import { expectScreenFits, FIT_SCREENS } from './helpers/screens';
import { fakeTenantDto } from './helpers/fake-jwt';
import { fakeImpersonationSession, FAKE_NOW } from '../support/fake/playwright';

/**
 * Screen fit under a context banner (owner rule: no screen scroll from 1280 x 585 up). The banner (impersonating,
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
	// the sign-in already loaded a page of this tab and read the (empty) list a moment ago: the case is a tab that
	// opens with a session listed, so the tab starts with nothing read (a new tab has no session reads)
	await page.evaluate(() => window.sessionStorage.clear());
	await page.goto('/operator/tenants');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await expect(page.getByRole('region', { name: banner })).toBeVisible();
	await pickCompany(page, 'Company 3 ');
}

for (const screen of FIT_SCREENS) {
	test.describe(`${screen.name}: a page under a context banner fits`, () => {
		test.beforeEach(async ({ page }) => {
			await resetMock();
			await page.setViewportSize({ width: screen.width, height: screen.height });
		});

		test('impersonating: Companies, a company open', async ({ page }) => {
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
			await openCompanyUnder(page, 'Impersonation session');
			await expectScreenFits(page);
		});

		test('acting in a company, outside the scope tree: Companies, a company open', async ({
			page
		}) => {
			await enterAcme(page, {}, screen.width, screen.height);
			await registerMocks([companiesList]);
			await openCompanyUnder(page, 'Tenant context');
			await expectScreenFits(page);
		});
	});
}
