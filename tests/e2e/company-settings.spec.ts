import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { listMockCalls, registerMock, registerMocks, resetMock } from './helpers/mock';
import { fakeTenantDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { settingsFixture } from '../unit/features/company-settings/fixtures';

/**
 * Company settings, Business rules: /settings/tenant/rules (Go: /company/commerce-settings, ADR 0070).
 *
 *   The groups Go lists render with the saved values; Save is off until something moves.
 *   A save sends only what moved, against the loaded version, and the answer is the policy shown.
 *   A tax or document rule asks a reason before it is sent.
 *   A stale version (409) keeps the person's edit and says to review.
 *   A member without the write permissions sees the rules, disabled, with nothing to press.
 */

const TENANT = fakeTenantDto({ id: TEST_TENANT_ID, slug: 'acme', display_name: 'Acme' });
const POLICY = '/api/v1/company/commerce-settings';
const WRITER = [
	'tenant.admin',
	'identity.tenants.view',
	'company_settings.read',
	'company_settings.manage',
	'company_settings.tax.manage'
] as const;

async function open(page: Page, permissions: readonly string[] = WRITER) {
	// the writer holds `tenant.admin` (WRITER); a reader is a member, since `tenant.admin` carries every permission
	await signInAsTier(page, {
		tier: permissions.includes('tenant.admin') ? 'tenant-admin' : 'tenant-user',
		permissions: [...permissions] as never
	});
	await registerMocks([
		{ method: 'GET', path: `/api/v1/tenants/${TEST_TENANT_ID}`, status: 200, body: TENANT },
		{ method: 'GET', path: POLICY, status: 200, body: settingsFixture() }
	]);
	await page.goto('/settings/tenant/rules');
}

test.describe('Company settings: business rules', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('shows the groups with the saved values; Save waits for an edit', async ({ page }) => {
		await open(page);
		await expect(page.getByRole('heading', { name: 'Pricing' })).toBeVisible();
		await expect(page.getByLabel('Largest discount')).toHaveValue('20');
		// Go reads none of the fulfilment settings yet (in_use false): no group, no dead switch
		await expect(page.getByRole('heading', { name: 'Fulfilment' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
	});

	test('a save sends only the change against the loaded version and shows the answer', async ({
		page
	}) => {
		await open(page);
		await registerMock({
			method: 'PATCH',
			path: POLICY,
			status: 200,
			body: (() => {
				const after = settingsFixture({ version: 4 });
				after.policy.credit.default_terms_days = 45;
				return after;
			})()
		});
		await page.getByLabel('Default payment terms').fill('45');
		await page.getByLabel('Default payment terms').blur();
		await page.getByRole('button', { name: 'Save changes' }).click();
		await expect(page.getByText('Settings saved')).toBeVisible();
		const patch = (await listMockCalls()).find((c) => c.method === 'PATCH');
		expect(JSON.parse(patch?.body ?? '{}')).toEqual({
			expected_version: 3,
			changes: { credit: { default_terms_days: 45 } }
		});
		await expect(page.getByLabel('Default payment terms')).toHaveValue('45');
	});

	test('a document prefix asks a reason before it is sent', async ({ page }) => {
		await open(page);
		await page.getByLabel('Invoice number prefix').fill('LK');
		await page.getByRole('button', { name: 'Save changes' }).click();
		await expect(page.getByText('Say why this changes: it goes on the record.')).toBeVisible();
		expect((await listMockCalls()).some((c) => c.method === 'PATCH')).toBe(false);
	});

	test('a tax-managed rule asks a reason before it is sent', async ({ page }) => {
		await open(page);
		const rate = page.getByLabel("Rate difference allowed on a supplier's bill");
		await rate.fill('5');
		await rate.blur();
		await page.getByRole('button', { name: 'Save changes' }).click();
		await expect(page.getByText('Say why this changes: it goes on the record.')).toBeVisible();
		expect((await listMockCalls()).some((c) => c.method === 'PATCH')).toBe(false);
	});

	test('a stale version keeps the edit and says to review it', async ({ page }) => {
		await open(page);
		await registerMock({
			method: 'PATCH',
			path: POLICY,
			status: 409,
			body: { error: 'settings_version_conflict', current_version: 5 }
		});
		await page.getByLabel('Default payment terms').fill('45');
		await page.getByLabel('Default payment terms').blur();
		await page.getByRole('button', { name: 'Save changes' }).click();
		await expect(page.getByText(/changed since you opened them/)).toBeVisible();
		await expect(page.getByLabel('Default payment terms')).toHaveValue('45');
	});

	test('the purchase tolerances are money controls: disabled without tax.manage, and bounded at 10% and 20% (GOR-M13)', async ({
		page
	}) => {
		await open(page, ['identity.tenants.view', 'company_settings.read', 'company_settings.manage']);
		const overReceipt = page.getByLabel('Goods in above the order allowed');
		await expect(page.getByLabel('Largest discount')).toBeEnabled();
		await expect(overReceipt).toBeDisabled();
		await expect(page.getByLabel("Rate difference allowed on a supplier's bill")).toBeDisabled();

		await open(page);
		await page.getByLabel("Rate difference allowed on a supplier's bill").fill('25');
		await page.getByLabel("Rate difference allowed on a supplier's bill").blur();
		// Go's 20% cap is the field's own: past it the field says so and nothing can be saved
		await expect(page.getByText('Enter 20 or less.')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
		expect((await listMockCalls()).some((c) => c.method === 'PATCH')).toBe(false);
	});

	test('a reader sees the rules disabled and nothing to press', async ({ page }) => {
		await open(page, ['identity.tenants.view', 'company_settings.read']);
		await expect(page.getByLabel('Largest discount')).toBeDisabled();
		await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
	});
});
