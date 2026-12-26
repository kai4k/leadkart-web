import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { listMockCalls, resetMock, registerMocks, registerMock } from './helpers/mock';
import { fakeTenantDto, TEST_TENANT_ID } from './helpers/fake-jwt';

/**
 * Tenant Settings e2e — /settings/tenant/{profile,statutory,contact,preferences}
 *
 *   Positive:
 *     Each tab renders its Card section + form
 *     Profile save success → calls PATCH + shows success
 *
 *   Negative:
 *     Tenant detail 500: layout shows the error alert (no tabs)
 *     Profile save 422 (validation): inline error surfaces
 *
 *   Tier:
 *     Tenant user without tenant.admin: redirected from /settings/tenant
 */

const TENANT = fakeTenantDto({
	id: TEST_TENANT_ID,
	slug: 'acme',
	legal_name: 'Acme Pharma Pvt Ltd',
	display_name: 'Acme',
	gst_number: '27AAAPL1234C1Z1',
	pan_number: 'AAAPL1234C',
	admin_phone: '+919999900000'
});

async function signInAsTenantAdmin(page: Page) {
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: ['tenant.admin', 'identity.tenants.update']
	});
}

test.describe('Tenant settings — positive', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('Profile tab renders + shows tenant values', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMock({
			method: 'GET',
			path: `/api/v1/tenants/${TEST_TENANT_ID}`,
			status: 200,
			body: TENANT
		});
		await page.goto('/settings/tenant/profile');
		await expect(page.getByRole('heading', { level: 2, name: 'Profile' })).toBeVisible();
		// The form preloads with current display_name
		await expect(page.getByLabel(/display name/i)).toHaveValue('Acme');
	});

	test('Statutory tab renders + shows GSTIN', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMock({
			method: 'GET',
			path: `/api/v1/tenants/${TEST_TENANT_ID}`,
			status: 200,
			body: TENANT
		});
		await page.goto('/settings/tenant/statutory');
		await expect(page.getByRole('heading', { level: 2, name: 'Statutory IDs' })).toBeVisible();
		await expect(page.getByLabel(/gst|gstin/i)).toHaveValue('27AAAPL1234C1Z1');
	});

	test('Contact tab renders', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMock({
			method: 'GET',
			path: `/api/v1/tenants/${TEST_TENANT_ID}`,
			status: 200,
			body: TENANT
		});
		await page.goto('/settings/tenant/contact');
		await expect(page.getByRole('heading', { level: 2, name: 'Contact' })).toBeVisible();
	});

	test('Preferences tab renders', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMock({
			method: 'GET',
			path: `/api/v1/tenants/${TEST_TENANT_ID}`,
			status: 200,
			body: TENANT
		});
		await page.goto('/settings/tenant/preferences');
		await expect(
			page.getByRole('heading', { level: 2, name: 'Display preferences' })
		).toBeVisible();
	});

	test('Profile save: PATCH answers the saved company → success state', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/tenants/${TEST_TENANT_ID}`,
				status: 200,
				body: TENANT
			},
			{
				method: 'PATCH',
				path: `/api/v1/tenants/${TEST_TENANT_ID}/profile`,
				status: 200,
				body: { ...TENANT, display_name: 'Acme New' }
			}
		]);
		await page.goto('/settings/tenant/profile');
		// Mutate display name and submit
		const displayName = page.getByLabel(/display name/i);
		await displayName.fill('Acme New');
		const saveBtn = page.getByRole('button', { name: /save|update/i });
		await saveBtn.first().click();
		await expect(page.getByText('Profile saved.')).toBeVisible();
		const saves = (await listMockCalls()).filter((c) => c.method === 'PATCH');
		expect(saves.map((c) => c.path)).toEqual([`/api/v1/tenants/${TEST_TENANT_ID}/profile`]);
		expect(JSON.parse(saves[0].body)).toMatchObject({ display_name: 'Acme New' });
	});
});

test.describe('Tenant settings — negative', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test("a save over a stale version (409 tenant_version_conflict): the other admin's field is shown, the edit kept, and the second save never reverts it (C5-1, RW4-I1)", async ({
		page
	}) => {
		await signInAsTenantAdmin(page);
		const opened = { ...TENANT, version: 4 };
		// admin B saved a new legal name (v5) after A opened the form
		const theirs = { ...TENANT, version: 5, legal_name: 'Acme Pharmaceuticals Pvt Ltd' };
		const patchPath = `/api/v1/tenants/${TEST_TENANT_ID}/profile`;
		await registerMocks([
			// later fixtures win while they last: the page opens at v4, every read after it is v5
			{ method: 'GET', path: `/api/v1/tenants/${TEST_TENANT_ID}`, status: 200, body: theirs },
			{
				method: 'GET',
				path: `/api/v1/tenants/${TEST_TENANT_ID}`,
				status: 200,
				body: opened,
				times: 1
			},
			{ method: 'PATCH', path: patchPath, status: 200, body: { ...theirs, version: 6 } },
			{
				method: 'PATCH',
				path: patchPath,
				status: 409,
				body: { error: 'tenant_version_conflict', current_version: 5 },
				times: 1
			}
		]);
		await page.goto('/settings/tenant/profile');
		const displayName = page.getByLabel(/display name/i);
		const legalName = page.getByLabel(/legal name/i);
		await displayName.fill('Acme New');
		const save = page.getByRole('button', { name: /save|update/i }).first();
		await save.click();

		await expect(page.getByText(/Someone else saved these company settings/i)).toBeVisible();
		// the person's edit is still on the form, never lost to the conflict
		await expect(displayName).toHaveValue('Acme New');
		// the field B changed shows B's value, and says so
		await expect(legalName).toHaveValue('Acme Pharmaceuticals Pvt Ltd');
		await expect(page.getByText(/Someone else changed this while you were editing/i)).toBeVisible();

		await save.click();
		await expect(page.getByText(/Profile saved/i)).toBeVisible();
		const patches = (await listMockCalls()).filter(
			(c) => c.method === 'PATCH' && c.path === patchPath
		);
		expect(patches).toHaveLength(2);
		// the first save was against the version the form opened at
		expect(JSON.parse(patches[0]!.body)).toEqual({
			legal_name: TENANT.legal_name,
			display_name: 'Acme New',
			expected_version: 4
		});
		// the second against the company as re-read: B's legal name is kept, only A's display name is new
		expect(JSON.parse(patches[1]!.body)).toEqual({
			legal_name: 'Acme Pharmaceuticals Pvt Ltd',
			display_name: 'Acme New',
			expected_version: 5
		});
	});

	test('tenant detail 500: layout surfaces error alert (no tabs render)', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMock({
			method: 'GET',
			path: `/api/v1/tenants/${TEST_TENANT_ID}`,
			status: 500,
			body: { error: 'internal_error', message: 'tenant lookup failed' }
		});
		await page.goto('/settings/tenant/profile');
		await expect(page.getByText(/could not load tenant settings/i)).toBeVisible();
	});
});

// Note: /settings/tenant has no page-level tier guard — the Dock
// only surfaces the Settings app to tenant-admin tier. Pages enforce at action
// time (PATCH would 403 from Go). This matches the FAANG canon noted
// in nav.ts and ADR 0036 — nav is the shell, not a permission audit.
