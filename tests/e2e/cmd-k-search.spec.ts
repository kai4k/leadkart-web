import { RecordSearchResponse } from '../../src/lib/api/generated/openapi-zod';
import { fake } from '../support/fake/playwright.ts';
import { expect, test } from './helpers/test';
import { registerMock, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';

/**
 * Cmd+K omni-search palette (frontend wiring of /v1/search).
 *
 *   The palette is a bits-ui Dialog, so a query has to be scoped to the dialog
 *   element (role="dialog") rather than to the page — a page-level locator sees
 *   the trigger and the (unrendered) portal together.
 */

test.describe('Cmd+K search palette — visibility gate', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('trigger visible for operator tier', async ({ page }) => {
		await signInAsTier(page, {
			tier: 'platform-super',
			permissions: ['platform.tenants.view', 'platform.users.view']
		});
		await page.goto('/home');
		await expect(page.locator('button[aria-label="Search ⌘K"]')).toBeVisible();
	});

	test('palette is available to a tenant user: pages and records, no directory search', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['crm.leads.read', 'identity.meta.request_permission_elevation']
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/permission-requests',
			status: 200,
			body: { requests: [], has_more: false, sort: 'created:asc' }
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/search/records',
			status: 200,
			body: fake(RecordSearchResponse, { groups: [], has_partial: false })
		});
		await page.goto('/home');
		await page.locator('button[aria-label="Search ⌘K"]').click();
		const dialog = page.getByRole('dialog');
		await expect(dialog.getByPlaceholder('Search pages and records…')).toBeVisible();
		await expect(dialog.getByRole('option', { name: 'Leads' })).toBeVisible();
		await expect(dialog.getByRole('option', { name: 'Tenants' })).toHaveCount(0);
		await dialog.getByRole('combobox', { name: 'Search' }).fill('appr');
		await expect(dialog.getByRole('option', { name: 'Approvals' })).toBeVisible();
		await expect(dialog.getByRole('option', { name: 'Leads' })).toHaveCount(0);
		await dialog.getByRole('option', { name: 'Approvals' }).click();
		await expect(page).toHaveURL(/\/approvals\/mine\/permissions$/);
	});
});
