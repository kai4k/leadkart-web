import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { fakeGstRate } from '../support/fake/playwright';
import { listMockCalls, registerMocks } from './helpers/mock';
import { fakeTenantDto, TEST_TENANT_ID, type Permission } from './helpers/fake-jwt';
import {
	GST_RATES,
	gstRateChanged,
	gstRatePath,
	gstRatesList,
	gstRatesSettingUp
} from './helpers/gst-rate-fixtures';

/**
 * Company settings, GST rates: /settings/tenant/gst-rates (Go: /company/gst-rates).
 *
 *   The list shows each rate's percent, name, who confirmed it and when, and whether it is in use.
 *   A tax manager adds a slab with a confirmation and a reason; the list is read again (the policy version moved).
 *   A rate is deactivated with a reason, never deleted.
 *   A reader (company_settings.read only) sees the list and nothing to press.
 *   While Go seeds a new company's rates (policy version 0, empty), the section says so and holds Add rate.
 */

const TENANT = fakeTenantDto({ id: TEST_TENANT_ID, slug: 'acme', display_name: 'Acme' });
const MANAGER: Permission[] = [
	'tenant.admin',
	'identity.tenants.view',
	'company_settings.read',
	'company_settings.tax.manage'
];
const READER: Permission[] = ['identity.tenants.view', 'company_settings.read'];
const RATE_18 = '00000000-0000-4000-8000-0000000009a1';
const RATE_5 = '00000000-0000-4000-8000-0000000009a2';

async function open(page: Page, permissions: Permission[], list = gstRatesList(rates())) {
	await signInAsTier(page, {
		tier: permissions.includes('tenant.admin') ? 'tenant-admin' : 'tenant-user',
		permissions
	});
	await registerMocks([
		{ method: 'GET', path: `/api/v1/tenants/${TEST_TENANT_ID}`, status: 200, body: TENANT },
		list
	]);
	await page.goto('/settings/tenant/gst-rates');
	await page.waitForSelector('html[data-hydrated="true"]');
}

function rates() {
	return [
		fakeGstRate({
			id: RATE_18,
			rate_bps: 1800,
			label: 'GST 18%',
			confirmed_by: 'Anita Rao',
			active: true
		}),
		fakeGstRate({ id: RATE_5, rate_bps: 500, label: 'GST 5%', active: true })
	];
}

const section = (page: Page) => page.getByTestId('gst-rates');

test.describe('Company settings: GST rates', () => {
	test('lists each rate by its percent, with its confirmation and state; the tab is in the section nav', async ({
		page
	}) => {
		await open(page, MANAGER);
		await expect(section(page).getByText('18%', { exact: true })).toBeVisible();
		await expect(section(page).getByText('5%', { exact: true })).toBeVisible();
		await expect(section(page).getByText(/Confirmed by Anita Rao on /)).toBeVisible();
		await expect(page.getByRole('link', { name: 'GST rates' })).toHaveAttribute(
			'aria-current',
			'page'
		);
	});

	test('a tax manager adds a slab with its confirmation and reason; the list is read again', async ({
		page
	}) => {
		await open(page, MANAGER);
		const added = fakeGstRate({ rate_bps: 4000, label: 'GST 40%', active: true });
		await page.getByRole('button', { name: 'Add rate' }).click();
		const dialog = page.getByRole('dialog', { name: 'Add a GST rate' });
		await dialog.getByLabel('Rate').selectOption('4000');
		await dialog.getByLabel('Name').fill('GST 40%');
		await dialog.getByLabel('Confirmed by').fill('Anita Rao');
		await dialog.getByLabel('Reason').fill('Luxury goods');
		await registerMocks([gstRateChanged('POST', added), gstRatesList([...rates(), added], 4)]);
		await dialog.getByRole('button', { name: 'Add rate' }).click();
		await expect(page.getByText('GST rate added')).toBeVisible();
		await expect(section(page).getByText('40%', { exact: true })).toBeVisible();
		const post = (await listMockCalls()).find((c) => c.method === 'POST' && c.path === GST_RATES);
		expect(JSON.parse(post?.body ?? '{}')).toMatchObject({
			rate_bps: 4000,
			label: 'GST 40%',
			confirmed_by: 'Anita Rao',
			confirmed_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
			reason: 'Luxury goods'
		});
	});

	test("Go's refusal of a name the list already has shows on the name field", async ({ page }) => {
		await open(page, MANAGER);
		await page.getByRole('button', { name: 'Add rate' }).click();
		const dialog = page.getByRole('dialog', { name: 'Add a GST rate' });
		await dialog.getByLabel('Rate').selectOption('1800');
		await dialog.getByLabel('Name').fill('gst 18%');
		await dialog.getByLabel('Confirmed by').fill('Anita Rao');
		await dialog.getByLabel('Reason').fill('Again');
		await registerMocks([
			{
				method: 'POST',
				path: GST_RATES,
				status: 422,
				body: { error: 'validation_failed', errors: { label: ['duplicate'] } }
			}
		]);
		await dialog.getByRole('button', { name: 'Add rate' }).click();
		await expect(dialog.getByText('This is already listed.')).toBeVisible();
		await expect(dialog).toBeVisible();
	});

	test('a rate is deactivated with a reason, never deleted', async ({ page }) => {
		await open(page, MANAGER);
		await expect(section(page).getByRole('button', { name: /delete|remove/i })).toHaveCount(0);
		await section(page).getByRole('button', { name: 'Deactivate GST 18%' }).click();
		const confirm = page.getByRole('alertdialog', { name: 'Deactivate GST 18% (18%)?' });
		const off = fakeGstRate({ id: RATE_18, rate_bps: 1800, label: 'GST 18%', active: false });
		await registerMocks([gstRateChanged('PATCH', off), gstRatesList([off, rates()[1]!], 4)]);
		await confirm.getByLabel('Reason').fill('Moved to 5%');
		await confirm.getByRole('button', { name: 'Deactivate' }).click();
		await expect(page.getByText('GST rate deactivated')).toBeVisible();
		await expect(section(page).getByRole('button', { name: 'Reactivate GST 18%' })).toBeVisible();
		const patch = (await listMockCalls()).find((c) => c.method === 'PATCH');
		expect(patch?.path).toBe(gstRatePath(RATE_18));
		expect(JSON.parse(patch?.body ?? '{}')).toEqual({ active: false, reason: 'Moved to 5%' });
	});

	test('a reader sees the rates and nothing to press', async ({ page }) => {
		await open(page, READER);
		await expect(section(page).getByText('18%', { exact: true })).toBeVisible();
		await expect(section(page).getByRole('button')).toHaveCount(0);
	});

	test('while Go seeds the rates: the section says so, holds Add rate, and Refresh finds the seed', async ({
		page
	}) => {
		await open(page, MANAGER, gstRatesSettingUp());
		await expect(section(page).getByText('Your GST rates are being set up')).toBeVisible();
		await expect(section(page).getByText('No GST rate yet')).toHaveCount(0);
		await expect(section(page).getByRole('button', { name: 'Add rate' })).toBeDisabled();
		await registerMocks([gstRatesList(rates(), 1)]);
		await section(page).getByRole('button', { name: 'Refresh' }).click();
		await expect(section(page).getByText('18%', { exact: true })).toBeVisible();
		await expect(section(page).getByRole('button', { name: 'Add rate' })).toBeEnabled();
	});
});
