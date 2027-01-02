import { expect, test } from './helpers/test';
import { signInAsTier, type SignInOpts } from './helpers/sign-in';
import { registerMocks } from './helpers/mock';
import { fakeTenantDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { SCREEN_SAMPLES } from './helpers/screens';
import {
	documentSettingsFixture,
	settingsFixture
} from '../unit/features/company-settings/company-settings-fixtures';

/**
 * The settings frame: Account settings are one working sheet. The sections are the frame's nav, the current
 * one marked; from 1280 x 768 up the page itself does not scroll, the open section scrolls inside its pane.
 */

test.describe('Account settings frame', () => {
	test('the sections are the frame nav and Security is current', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user' });
		await page.goto('/settings/account/security');
		const nav = page.getByRole('navigation', { name: 'Account settings sections' });
		await expect(nav.getByRole('link')).toHaveText([
			'Profile',
			'Security',
			'Sessions',
			'Notifications'
		]);
		await expect(nav.getByRole('link', { name: 'Security' })).toHaveAttribute(
			'aria-current',
			'page'
		);
	});
});

/**
 * Screen fit over every SCREEN_SAMPLES sample, for the account frame, the company frame and Business rules (a long form
 * in a pane): the document never scrolls; from the floor up neither does the shell's one scroller (the open section
 * scrolls inside its pane), and below it the screen scrolls with every control reachable.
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
		path: '/settings/tenant/documents',
		ready: { level: 2, name: 'Letterhead' },
		who: {
			tier: 'tenant-admin',
			permissions: [
				'tenant.admin',
				'identity.tenants.view',
				'company_settings.read',
				'company_settings.manage'
			]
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
		for (const screen of SCREEN_SAMPLES) {
			test(`${p.path} at ${screen.name}: ${screen.promise}`, async ({ page }) => {
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await signInAsTier(page, p.who);
				await registerMocks([
					{ method: 'GET', path: `/api/v1/tenants/${TEST_TENANT_ID}`, status: 200, body: TENANT },
					{
						method: 'GET',
						path: '/api/v1/company/commerce-settings',
						status: 200,
						body: settingsFixture()
					},
					{
						method: 'GET',
						path: '/api/v1/company/document-settings',
						status: 200,
						body: documentSettingsFixture()
					},
					{
						method: 'GET',
						path: '/api/v1/company/bank-accounts',
						status: 200,
						body: { items: [], has_more: false }
					}
				]);
				await page.goto(p.path);
				await screen.expectScreen(page, page.getByRole('heading', p.ready));
				// and the document behind the shell does not scroll either
				const documentOverflow = await page.evaluate(
					() => document.documentElement.scrollHeight - document.documentElement.clientHeight
				);
				expect(documentOverflow, 'document scroll').toBeLessThanOrEqual(1);
			});
		}
	}
});
