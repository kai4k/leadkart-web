import { expect, type Page } from '@playwright/test';
import { signInAsTier } from './sign-in';
import { registerMocks } from './mock';
import { fakeTenantDto, TEST_TENANT_ID, TEST_TENANT_SLUG } from './fake-jwt';
import { setPrefs } from './materials';

/** The company a LeadKart operator acts in, in the specs that need a tenant context. */
export const ACME = fakeTenantDto({
	id: '00000000-0000-4000-8000-0000000000a1',
	slug: 'acme-pharma',
	display_name: 'Acme Pharma',
	legal_name: 'Acme Pharma Pvt Ltd'
});

/**
 * Sign in as the platform super user, pick Acme Pharma on the tenants list (the BFF sets the scope cookie) and
 * land on the scope's profile page, at the given viewport width. `extra` are `lk_ui` preference overrides.
 */
export async function enterAcme(
	page: Page,
	extra: Record<string, string>,
	width: number,
	height = 800
) {
	await page.setViewportSize({ width, height });
	await setPrefs(page, extra);
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: ['platform.tenants.view', 'platform.tenants.manage'],
		is_super_user: true,
		tenant_id: TEST_TENANT_ID,
		tenant_slug: TEST_TENANT_SLUG
	});
	await registerMocks([
		{ method: 'GET', path: '/api/v1/platform/tenants', status: 200, body: { tenants: [ACME] } },
		{ method: 'GET', path: `/api/v1/tenants/${ACME.id}`, status: 200, body: ACME },
		{ method: 'GET', path: '/api/v1/tenants', status: 200, body: { tenants: [ACME] } },
		{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
		{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } },
		{
			method: 'GET',
			path: `/api/v1/tenants/${ACME.id}/audit/events`,
			status: 200,
			body: { events: [], has_more: false }
		}
	]);
	await page.goto('/operator/tenants');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await page.getByText('Acme Pharma').first().click();
	await page.waitForURL(/\/operator\/scope\/profile$/);
}
