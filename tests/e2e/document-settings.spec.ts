import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import type { Permission } from '../../src/lib/features/auth/permissions';
import { listMockCalls, registerMock, registerMocks, resetMock } from './helpers/mock';
import { fakeTenantDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { documentSettingsFixture } from '../unit/features/company-settings/company-settings-fixtures';

/**
 * Company settings, Documents: /settings/tenant/documents (Go: /company/document-settings).
 *
 *   The saved values show; Save is off until something moves.
 *   A save replaces every field against the loaded version and shows the answer.
 *   A member without company_settings.manage sees them, disabled, with nothing to press.
 */

const TENANT = fakeTenantDto({ id: TEST_TENANT_ID, slug: 'acme', display_name: 'Acme' });
const SETTINGS = '/api/v1/company/document-settings';
const WRITER = [
	'identity.tenants.view',
	'company_settings.read',
	'company_settings.manage'
] as const;

/** The writer is an Administrator; a `member` holds only the names given. */
async function open(page: Page, member?: readonly Permission[]) {
	await signInAsTier(page, {
		tier: member ? 'tenant-user' : 'tenant-admin',
		permissions: [...(member ?? WRITER)]
	});
	await registerMocks([
		{ method: 'GET', path: `/api/v1/tenants/${TEST_TENANT_ID}`, status: 200, body: TENANT },
		{ method: 'GET', path: SETTINGS, status: 200, body: documentSettingsFixture() },
		{
			method: 'GET',
			path: '/api/v1/company/bank-accounts',
			status: 200,
			body: { items: [], has_more: false }
		}
	]);
	await page.goto('/settings/tenant/documents');
}

test.describe('Company settings: documents', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('a save replaces the settings against the loaded version and shows the answer', async ({
		page
	}) => {
		await open(page);
		const save = page.getByRole('button', { name: 'Save changes' });
		await expect(page.getByRole('heading', { name: 'Letterhead' })).toBeVisible();
		await expect(save).toBeDisabled();
		await registerMock({
			method: 'PUT',
			path: SETTINGS,
			status: 200,
			body: documentSettingsFixture({ version: 3, jurisdiction: 'Jaipur' })
		});
		await page.getByLabel('Jurisdiction').fill('Jaipur');
		await save.click();
		await expect(page.getByText('Document settings saved')).toBeVisible();
		const put = (await listMockCalls()).find((c) => c.method === 'PUT');
		expect(JSON.parse(put?.body ?? '{}')).toMatchObject({
			expected_version: 2,
			jurisdiction: 'Jaipur'
		});
		await expect(page.getByLabel('Jurisdiction')).toHaveValue('Jaipur');
		await expect(save).toBeDisabled();
	});

	test('without company_settings.manage they are read only', async ({ page }) => {
		await open(page, ['identity.tenants.view', 'company_settings.read']);
		await expect(page.getByLabel('Jurisdiction')).toBeDisabled();
		await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
	});
});
