import { expect, test } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { listMockCalls, registerMocks } from './helpers/mock';
import { fakeTenantDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { fakeDrugLicence } from '../support/fake/fake-record-factories.ts';

/** Settings › Drug licences: the list, adding one, deactivating one. */

const LIST = `/api/v1/tenants/${TEST_TENANT_ID}/drug-licences`;
const LICENCE = fakeDrugLicence(
	{
		id: '7b0c6d3e-2f7a-4c55-9d5e-3a1f0b2c4d5e',
		forms: ['20B', '21B'],
		number: 'MH-TZ3-123456',
		valid_from: '2026-04-01',
		active: true,
		status: 'active',
		version: 1
	},
	{ include: [] }
);

test.describe('Drug licences', () => {
	test.beforeEach(async ({ page }) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['identity.tenants.view', 'identity.tenants.update']
		});
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/tenants/${TEST_TENANT_ID}`,
				status: 200,
				body: fakeTenantDto({ id: TEST_TENANT_ID })
			},
			{ method: 'GET', path: LIST, status: 200, body: { items: [LICENCE], has_more: false } }
		]);
	});

	test('a licence is added with its forms and dates, and listed', async ({ page }) => {
		await registerMocks([{ method: 'POST', path: LIST, status: 201, body: { id: LICENCE.id } }]);
		await page.goto('/settings/tenant/licences');
		await expect(page.getByText('MH-TZ3-123456')).toBeVisible();
		await expect(page.getByText('From 1 Apr 2026 · No end')).toBeVisible();

		await page.getByRole('button', { name: 'Add licence' }).first().click();
		const sheet = page.getByRole('dialog');
		await sheet.getByLabel('Form 20C').check();
		await sheet.getByLabel('Licence number').fill('MH-TZ3-999999');
		await sheet.getByLabel('Issuing state code').fill('27');
		const from = sheet.getByRole('group', { name: 'Valid from' });
		await from.getByRole('spinbutton').first().click();
		await page.keyboard.type('01042026');
		await sheet.getByRole('button', { name: 'Add licence' }).click();

		await expect(sheet).toBeHidden();
		const calls = await listMockCalls();
		const post = calls.find((c) => c.method === 'POST' && c.path === LIST);
		expect(JSON.stringify(post)).toContain('MH-TZ3-999999');
	});

	test('a deactivated licence reads Inactive', async ({ page }) => {
		await registerMocks([
			{
				method: 'POST',
				path: `${LIST}/${LICENCE.id}/deactivations`,
				status: 200,
				body: { ...LICENCE, active: false, status: 'inactive', version: 2 }
			}
		]);
		await page.goto('/settings/tenant/licences');
		await page.getByRole('button', { name: /MH-TZ3-123456/ }).click();
		await registerMocks([
			{
				method: 'GET',
				path: LIST,
				status: 200,
				body: {
					items: [{ ...LICENCE, active: false, status: 'inactive', version: 2 }],
					has_more: false
				}
			}
		]);
		await page.getByRole('menuitem', { name: 'Deactivate' }).click();
		await expect(page.getByTestId('drug-licences').getByText('Inactive').last()).toBeVisible();
	});
});
