/** The Reports app (ADR 0092): each report asks Go for the period and filters, and its export is saved under Go's name. */
import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, type MockFixture } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeMemberHit } from '../support/fake/playwright';
import { SCREEN_SAMPLES } from './helpers/screens';

const ID = '00000000-0000-4000-8000-00000000e4e4';
const SELLER = '00000000-0000-4000-8000-000000000061';
const SALES = '/api/v1/orders/reports/sales-registers';
const PURCHASE = '/api/v1/purchase/reports/purchase-registers';

const report = (path: string): MockFixture => ({
	method: 'GET',
	path,
	status: 200,
	body: {
		key: 'sales-register',
		title: 'Sales register',
		period: { from: '2026-11-01', to: '2026-11-30' },
		generated_at: '2026-11-24T05:00:00Z',
		columns: [
			{ key: 'number', label: 'Number', kind: 'text', total: false, priority: 1 },
			{ key: 'value', label: 'Value', kind: 'money', total: true, priority: 1 }
		],
		rows: [{ number: 'INV-1', value: 150000 }],
		totals: { value: 999900 },
		row_count: 1,
		has_more: false
	}
});

const exporting = (path: string, file: string): MockFixture[] => [
	{ method: 'POST', path: `${path}/export`, status: 202, body: { id: ID } },
	{
		method: 'GET',
		path: `/api/v1/exports/${ID}`,
		status: 200,
		body: { status: 'ready', format: 'csv', file_name: file, rows: 1 }
	},
	{
		method: 'GET',
		path: `/api/v1/exports/${ID}/file`,
		status: 200,
		headers: {
			'content-type': 'text/csv',
			'content-disposition': `attachment; filename="${file}"`
		},
		text: 'a,b\n'
	}
];

const asked = async (path: string) =>
	(await listMockCalls()).filter((c) => c.path === path).map((c) => c.query);

async function download(page: Page, item: string | RegExp) {
	await page.getByRole('button', { name: 'Export' }).first().click();
	const saved = page.waitForEvent('download');
	await page.getByRole('menuitem', { name: item }).click();
	return (await saved).suggestedFilename();
}

const SELLS = ['reports.sales.view', 'reports.sales.export'] as const;

test.describe('reports', () => {
	test('sales register: preset Last month sends from/to and shows totals', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: [...SELLS] });
		await registerMocks([report(SALES)]);
		await page.goto('/reports/sales-register');
		await page.getByRole('button', { name: 'Show filters' }).click();
		await page.getByRole('button', { name: 'Open calendar, Period' }).click();
		await page.getByRole('button', { name: 'Last month' }).click();
		await expect(page).toHaveURL(/from=2026-10-01&to=2026-10-31/);
		await expect.poll(() => asked(SALES)).toContainEqual('?from=2026-10-01&to=2026-10-31');
		await expect(page.getByText('₹9,999').first()).toBeVisible();
	});

	test('day book opens on today', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: [...SELLS] });
		await registerMocks([report(SALES)]);
		await page.goto('/reports/day-book');
		await expect.poll(() => asked(SALES)).toContainEqual('?from=2026-11-24&to=2026-11-24');
	});

	test('the seller filter never appears in the URL', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: [...SELLS] });
		await registerMocks([
			report(SALES),
			{
				method: 'GET',
				path: '/api/v1/users/search',
				status: 200,
				body: { members: [fakeMemberHit({ membership_id: SELLER, display_name: 'Asha Rao' })] }
			},
			{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
		]);
		await page.goto('/reports/sales-register');
		await page.getByRole('button', { name: 'Show filters' }).click();
		await page.getByRole('combobox', { name: 'Sales person' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Asha', { delay: 30 });
		await page.getByRole('option', { name: /Asha Rao/ }).click();
		await expect
			.poll(async () => (await asked(SALES)).some((q) => q.includes(`seller_id=${SELLER}`)))
			.toBe(true);
		expect(page.url()).not.toContain(SELLER);
	});

	test("export downloads under Go's name", async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: [...SELLS] });
		await registerMocks([report(SALES), ...exporting(SALES, 'sales-register.csv')]);
		await page.goto('/reports/sales-register');
		expect(await download(page, 'CSV')).toBe('sales-register.csv');
	});

	test('GSTR-1 B2B section downloads the offline CSV named by Go', async ({ page }) => {
		const path = '/api/v1/orders/reports/gstr-1-returns';
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['reports.gst.view', 'reports.gst.export']
		});
		await registerMocks([report(path), ...exporting(path, 'b2b.csv')]);
		await page.goto('/reports/gstr-1/b2b');
		expect(await download(page, /Offline tool CSV/)).toBe('b2b.csv');
		expect((await asked(`${path}/export`))[0]).toContain('section=b2b');
	});

	for (const [name, url, path] of [
		['purchase lines', '/reports/purchase-lines', '/api/v1/purchase/reports/purchase-lines'],
		['ITC summary', '/reports/itc-summary', '/api/v1/purchase/reports/itc-summaries'],
		['GSTR-3B', '/reports/gstr-3b', '/api/v1/orders/reports/gstr-3b-returns']
	] as const) {
		test(`${name} shows its rows`, async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['reports.gst.view', 'reports.purchase.view']
			});
			await registerMocks([report(path)]);
			await page.goto(url);
			await expect(page.getByText('INV-1').first()).toBeVisible();
		});
	}

	test('a Purchase Manager opens and exports the purchase register; the catalogue offers no ITC summary', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['reports.purchase.view', 'reports.purchase.export']
		});
		await registerMocks([report(PURCHASE), ...exporting(PURCHASE, 'purchase-register.csv')]);
		await page.goto('/reports');
		await expect(page.getByRole('link', { name: /ITC summary/ })).toHaveCount(0);
		await page.getByRole('link', { name: /Purchase register/ }).click();
		await expect(page.getByText('INV-1').first()).toBeVisible();
		expect(await download(page, 'CSV')).toBe('purchase-register.csv');
	});

	for (const { width, height, promise, expectScreen } of SCREEN_SAMPLES) {
		test(`at ${width} x ${height} ${promise}`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			await signInAsTier(page, { tier: 'tenant-user', permissions: [...SELLS] });
			await registerMocks([report(SALES)]);
			await page.goto('/reports/sales-register');
			await expectScreen(page, page.getByText('INV-1'));
		});
	}
});
