import type { Page } from '@playwright/test';
import { expect, test } from '../../e2e/helpers/servers';
import { signInForVisual } from '../fixtures/auth';
import { SNAPSHOT_OPTIONS, setPreferencesCookie, stabilise } from '../fixtures/stability';
import type { Preferences } from '../../../src/lib/features/preferences/schema';
import { registerMocks } from '../../e2e/helpers/mock';
import { tabBarMore } from '../../e2e/helpers/shell';
import { fakeTenantDto, TEST_TENANT_ID, TEST_TENANT_SLUG } from '../../e2e/helpers/fake-jwt';
import { giveScopeReason, openCompany } from '../../e2e/helpers/enter-scope';

/**
 * Visual regression: the navigation chrome of the Pebble World shell (successor of nav.visual.spec.ts, whose
 * sidebar sizes, horizontal nav and mobile sheet are gone).
 *
 *   the bottom dock and the side dock (a tenant admin, a short list of apps), both with a long, dense screen
 *   behind them; the bottom dock hidden by auto-hide with its handle; a short desk (1093 x 614); 200% zoom of
 *   1280 x 720 (640 x 360 at a scale factor of 2); the phone's tab bar and its More sheet; and the tenant-context
 *   banner (with the dock a LeadKart operator has inside a company).
 *
 * Viewport shots (not full page): the chrome is fixed to the viewport, and the glass layers are judged over the
 * wallpaper and over what scrolls beside them.
 */

const ADMIN = {
	tier: 'tenant-admin' as const,
	permissions: ['tenant.admin', 'identity.users.view', 'identity.roles.view']
};

async function open(page: Page, prefs: Partial<Preferences>, width: number, height = 800) {
	await page.setViewportSize({ width, height });
	await signInForVisual(page, {
		...ADMIN,
		mocks: [
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [], has_more: false }
			},
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [], has_more: false } }
		]
	});
	await setPreferencesCookie(page, prefs);
	await page.goto('/settings/users');
	await page.waitForLoadState('networkidle');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
}

async function shoot(page: Page, name: string) {
	await stabilise(page);
	await expect(page).toHaveScreenshot(`${name}.png`, { ...SNAPSHOT_OPTIONS });
}

test.describe('@visual dock', () => {
	for (const dock of ['bottom', 'side'] as const) {
		test(`${dock} dock`, async ({ page }) => {
			await open(page, { dock }, 1280);
			await shoot(page, `dock-${dock}`);
		});
	}

	test('bottom dock hidden by auto-hide (the handle shows)', async ({ page }) => {
		await open(page, { autoHideDock: 'on' }, 1280);
		await shoot(page, 'dock-bottom-hidden');
	});

	test('side dock hidden by auto-hide (the handle shows)', async ({ page }) => {
		await open(page, { dock: 'side', autoHideDock: 'on' }, 1280);
		await shoot(page, 'dock-side-hidden');
	});

	test('a short desk (1093 x 614)', async ({ page }) => {
		await open(page, {}, 1093, 614);
		await shoot(page, 'dock-short-desk');
	});

	test.describe('200% zoom of 1280 x 720', () => {
		test.use({ deviceScaleFactor: 2 });
		test('the phone shell on a short desk (640 x 360 at a scale factor of 2)', async ({ page }) => {
			await open(page, {}, 640, 360);
			await shoot(page, 'dock-zoom-200');
		});
	});

	test('phone tab bar (390 x 844)', async ({ page }) => {
		await open(page, {}, 390, 844);
		await shoot(page, 'tabbar-phone');
	});

	test('phone tab bar with the More sheet open (390 x 844)', async ({ page }) => {
		await open(page, {}, 390, 844);
		// the tab bar's More, exactly: Home's Today card has its own "N more to do"
		await tabBarMore(page).click();
		await expect(page.getByRole('dialog', { name: 'More apps' })).toBeVisible();
		await shoot(page, 'tabbar-phone-more-open');
	});

	test('tenant-context banner', async ({ page }) => {
		const acme = fakeTenantDto({
			id: '00000000-0000-4000-8000-0000000000a1',
			slug: 'acme-pharma',
			display_name: 'Acme Pharma',
			legal_name: 'Acme Pharma Pvt Ltd'
		});
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInForVisual(page, {
			tier: 'platform-super',
			permissions: ['platform.tenants.view', 'platform.tenants.manage'],
			is_super_user: true,
			tenant_id: TEST_TENANT_ID,
			tenant_slug: TEST_TENANT_SLUG,
			mocks: []
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/platform/tenants',
				status: 200,
				body: { tenants: [acme], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/tenants/${acme.id}`, status: 200, body: acme },
			{
				method: 'GET',
				path: '/api/v1/tenants',
				status: 200,
				body: { tenants: [acme], has_more: false }
			},
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [], has_more: false } }
		]);
		await page.goto('/operator/tenants');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		// a Companies row opens the company beside the list; "Open company" enters it (the reason dialog first)
		await openCompany(page, 'Acme Pharma');
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);
		await page.waitForLoadState('networkidle');
		await expect(page.getByRole('region', { name: 'Tenant context' })).toBeVisible();
		await shoot(page, 'dock-tenant-context-banner');
	});
});
