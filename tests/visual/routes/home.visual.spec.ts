import { test } from '../../e2e/helpers/servers';
import { homeSummary } from '../../support/home-fixtures';
import { fakePlatformStats } from '../../support/fake/playwright';
import { signInForVisual } from '../fixtures/auth';
import { expectShots, stabilise } from '../fixtures/stability';
import { VIEWPORTS } from '../fixtures/viewports';
import { pageSettled } from '../../e2e/helpers/page-settled-waits';

/**
 * Visual regression: /home for every Home (the owner's campus, the office's control room, the field rep's route,
 * accounts, and the staff Home). Baselines come from CI only (`[regen-visuals]`); the first run writes them.
 *
 * The role Homes read `GET /v1/home/summary`, answered from the shared fixtures so the shots show
 * the same Shree Lifecare numbers the design reference does. The staff Home reads `/v1/platform/stats`.
 */

// every number is on the shot, so every number is named
const PLATFORM_STATS_FIXTURE = fakePlatformStats(
	{
		tenants_total: 12,
		tenants_active: 9,
		tenants_suspended: 3,
		persons_total: 156,
		memberships_active: 132
	},
	{ seed: 'home-visual-platform-stats' }
);

const HOMES = [
	{
		name: 'owner',
		tier: 'tenant-admin' as const,
		permissions: ['tenant.admin']
	},
	{
		name: 'rep',
		tier: 'tenant-user' as const,
		permissions: ['crm.leads.read', 'orders.orders.read']
	},
	{
		name: 'accounts',
		tier: 'tenant-user' as const,
		permissions: ['orders.payments.read', 'orders.invoices.read']
	},
	{
		name: 'office',
		tier: 'tenant-user' as const,
		permissions: ['orders.orders.read', 'inventory.stock.read', 'dispatch.consignment_notes.read']
	}
];

for (const vp of VIEWPORTS) {
	test.describe(`@visual home: ${vp.name}`, () => {
		test.use({ viewport: { width: vp.width, height: vp.height } });

		test('staff', async ({ page }) => {
			await signInForVisual(page, {
				tier: 'platform-super',
				is_super_user: true,
				permissions: ['platform.tenants.view', 'platform.users.view'],
				mocks: [
					{
						method: 'GET',
						path: '/api/v1/platform/stats',
						status: 200,
						body: PLATFORM_STATS_FIXTURE
					}
				]
			});
			await page.goto('/home');
			await pageSettled(page);
			await stabilise(page);
			await expectShots(page, 'home-staff', vp.name);
		});

		for (const home of HOMES) {
			test(home.name, async ({ page }) => {
				await signInForVisual(page, {
					tier: home.tier,
					permissions: home.permissions,
					mocks: [
						{
							method: 'GET',
							path: '/api/v1/home/summary',
							status: 200,
							body: homeSummary(home.name as 'owner' | 'rep' | 'accounts' | 'office')
						}
					]
				});
				await page.goto('/home');
				await pageSettled(page);
				await stabilise(page);
				await expectShots(page, `home-${home.name}`, vp.name);
			});
		}
	});
}
