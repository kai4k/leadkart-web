import { expect, test } from './helpers/test';
import { signInAsTier, type SignInOpts } from './helpers/sign-in';
import { registerMocks, resetMock } from './helpers/mock';
import { fakeTenantDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { FIT_SCREENS } from './helpers/screens';
import { settingsFixture } from '../unit/features/company-settings/fixtures';

/**
 * The settings frame: Account settings are one working sheet. The sections are the frame's nav, the current
 * one marked; the page itself does not scroll at 1280 x 585, the open section scrolls inside its pane.
 */

test.describe('Account settings frame', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the sections are the frame nav and Security is current', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user' });
		await page.goto('/settings/account/security');
		const nav = page.getByRole('navigation', { name: 'Account settings sections' });
		await expect(nav.getByRole('link')).toHaveText(['Profile', 'Security', 'Sessions']);
		await expect(nav.getByRole('link', { name: 'Security' })).toHaveAttribute(
			'aria-current',
			'page'
		);
	});
});

/**
 * Screen fit over every FIT_SCREENS sample, for the account frame, the company frame and Business rules (a long form
 * in a pane): neither the document nor the shell's one scroller scrolls; the open section scrolls inside its pane.
 */
const TENANT = fakeTenantDto({ id: TEST_TENANT_ID, slug: 'acme', display_name: 'Acme' });
const PAGES: ReadonlyArray<{
	path: string;
	ready: { level: number; name: string };
	who: SignInOpts;
}> = [
	{
		path: '/settings/account/security',
		ready: { level: 2, name: 'Change password' },
		who: { tier: 'tenant-user' }
	},
	{
		path: '/settings/tenant/profile',
		ready: { level: 2, name: 'Profile' },
		who: {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.tenants.view', 'identity.tenants.update']
		}
	},
	{
		path: '/settings/tenant/rules',
		ready: { level: 2, name: 'Pricing' },
		who: {
			tier: 'tenant-admin',
			permissions: [
				'tenant.admin',
				'identity.tenants.view',
				'company_settings.read',
				'company_settings.manage'
			]
		}
	}
];

test.describe('Settings fit the screen', () => {
	for (const p of PAGES) {
		for (const screen of FIT_SCREENS) {
			test(`${p.path} at ${screen.name}: nothing scrolls but the section pane`, async ({
				page
			}) => {
				await resetMock();
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await signInAsTier(page, p.who);
				await registerMocks([
					{ method: 'GET', path: `/api/v1/tenants/${TEST_TENANT_ID}`, status: 200, body: TENANT },
					{
						method: 'GET',
						path: '/api/v1/company/commerce-settings',
						status: 200,
						body: settingsFixture()
					}
				]);
				await page.goto(p.path);
				await expect(page.getByRole('heading', p.ready)).toBeVisible();
				const m = await page.evaluate(() => {
					const s = document.querySelector('[data-shell="screen"]')!;
					const d = document.documentElement;
					return {
						document: d.scrollHeight - d.clientHeight,
						scroll: s.scrollHeight,
						client: s.clientHeight,
						inline: s.scrollWidth - s.clientWidth
					};
				});
				expect(m.document, 'document scroll').toBeLessThanOrEqual(1);
				expect(m.scroll, 'screen scrollHeight').toBeLessThanOrEqual(m.client);
				expect(m.inline, 'no sideways scroll').toBeLessThanOrEqual(0);
			});
		}
	}
});
