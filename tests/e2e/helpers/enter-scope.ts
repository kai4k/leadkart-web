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

/** The reason every spec gives on entering a company, and what Go then receives as X-Tenant-Scope-Reason. */
export const E2E_SCOPE_PURPOSE = 'Customer support request';
export const E2E_SCOPE_DETAILS = 'e2e support ticket';
export const E2E_SCOPE_REASON = `${E2E_SCOPE_PURPOSE}: ${E2E_SCOPE_DETAILS}`;

/**
 * ADR 0076 P3: opening a company asks for a reason first. Call right after the click that opens it (tenants
 * list row, person page, command palette): picks a purpose, types the details and enters.
 */
export async function giveScopeReason(
	page: Page,
	purpose: string = E2E_SCOPE_PURPOSE,
	details: string = E2E_SCOPE_DETAILS
) {
	const dialog = page.getByRole('dialog', { name: /^Enter / });
	await expect(dialog).toBeVisible();
	await dialog.getByLabel(/^Reason/).selectOption({ label: purpose });
	if (details) await dialog.getByLabel(/^Details/).fill(details);
	await dialog.getByRole('button', { name: 'Enter company' }).click();
}

/** Pick a company on the Companies list: its row opens beside the list (its page is not entered yet). */
export async function pickCompany(page: Page, name: string) {
	await page
		.locator('[data-testid="companies-list"]')
		.getByRole('button', { name: new RegExp(name) })
		.first()
		.click();
	await expect(page.getByTestId('company-detail')).toBeVisible();
}

/** Pick a company and press "Open company": the one entry (the reason dialog follows for another company). */
export async function openCompany(page: Page, name: string) {
	await pickCompany(page, name);
	await page.getByRole('button', { name: 'Open company' }).click();
}

/**
 * Sign in as the platform super user, pick Acme Pharma on the tenants list (the reason dialog, then the BFF sets
 * the scope cookie) and land on the scope's profile page, at the given viewport width. `extra` are `lk_ui`
 * preference overrides.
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
		{
			method: 'GET',
			path: '/api/v1/platform/tenants',
			status: 200,
			body: { has_more: false, tenants: [ACME] }
		},
		{ method: 'GET', path: `/api/v1/tenants/${ACME.id}`, status: 200, body: ACME },
		{
			method: 'GET',
			path: '/api/v1/tenants',
			status: 200,
			body: { has_more: false, tenants: [ACME] }
		},
		{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
		{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
		{
			method: 'GET',
			path: `/api/v1/tenants/${ACME.id}/audit/events`,
			status: 200,
			body: { events: [], has_more: false, sort: 'created:desc' }
		}
	]);
	await page.goto('/operator/tenants');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await openCompany(page, 'Acme Pharma');
	await giveScopeReason(page);
	await page.waitForURL(/\/operator\/scope\/profile$/);
}
