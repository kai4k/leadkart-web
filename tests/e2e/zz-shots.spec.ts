import { expect, test } from './helpers/test';
import { HOME_GREETING, signInAsTier, type SignInOpts } from './helpers/sign-in';

// TEMPORARY (integrator): screenshots of the dock and each role's Home for the integration report. Deleted after use.
const OUT = 'd:/Development/leadkart-web/.superpowers/sdd/2026-11-29-backlog/integration-shots';
const WHO: Record<string, SignInOpts> = {
	owner: { tier: 'tenant-admin', permissions: ['tenant.admin'] },
	office: {
		tier: 'tenant-user',
		permissions: ['dispatch.consignment_notes.read', 'purchase.orders.read']
	},
	rep: { tier: 'tenant-user', permissions: ['crm.leads.read', 'orders.orders.read'] },
	accounts: { tier: 'tenant-user', permissions: ['orders.payments.read', 'purchase.bills.read'] }
};
const SIZES = [
	{ name: '1920x945', width: 1920, height: 945 },
	{ name: '1280x585', width: 1280, height: 585 },
	{ name: 'phone-390x844', width: 390, height: 844 }
];

for (const scheme of ['light', 'dark'] as const) {
	for (const [kind, who] of Object.entries(WHO)) {
		for (const size of SIZES) {
			test(`${kind} ${size.name} ${scheme}`, async ({ page }) => {
				await page.emulateMedia({ colorScheme: scheme });
				await page.setViewportSize({ width: size.width, height: size.height });
				await signInAsTier(page, who);
				await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
				await expect(page.locator('[data-widget] [data-slot="skeleton"]')).toHaveCount(0);
				await page.waitForTimeout(400);
				await page.screenshot({ path: `${OUT}/home-${kind}-${size.name}-${scheme}.png` });
				if (kind === 'owner') {
					const dock = page.locator('[data-shell="desk"] nav').last();
					await dock.screenshot({ path: `${OUT}/dock-${size.name}-${scheme}.png` });
					if (size.name.startsWith('phone')) {
						await page.getByRole('button', { name: 'More' }).click();
						await page.waitForTimeout(400);
						await page.screenshot({ path: `${OUT}/tabbar-more-${size.name}-${scheme}.png` });
					}
				}
			});
		}
	}
}
