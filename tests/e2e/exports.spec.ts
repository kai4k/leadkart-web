/**
 * A list's Export (ADR 0094): the menu asks Go for the list as it is filtered, and the made file is saved under Go's
 * name. A finished export's notice downloads it too.
 */
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeNotification } from '../support/fake/playwright';

const ID = '00000000-0000-4000-8000-00000000e4e4';
const FILE = 'list.csv';
const empty = { items: [], has_more: false, sort: 'created_at' };

const made = [
	{
		method: 'GET' as const,
		path: `/api/v1/exports/${ID}`,
		status: 200,
		body: { status: 'ready', format: 'csv', file_name: FILE, rows: 1 }
	},
	{
		method: 'GET' as const,
		path: `/api/v1/exports/${ID}/file`,
		status: 200,
		headers: {
			'content-type': 'text/csv',
			'content-disposition': `attachment; filename="${FILE}"`
		},
		text: 'a,b\n'
	}
];

/** Each list: where it is, what it reads, the export it may ask for and one filter that must travel. */
const LISTS = [
	{
		name: 'Leads',
		url: '/leads?city=Pune',
		permissions: ['crm.leads.read', 'crm.leads.export'],
		reads: ['/api/v1/crm/leads'],
		route: '/api/v1/crm/leads/export',
		filter: 'city=Pune'
	},
	{
		name: 'Orders',
		url: '/orders/orders?status=confirmed',
		permissions: ['orders.orders.read', 'orders.orders.export'],
		reads: ['/api/v1/orders/orders'],
		route: '/api/v1/orders/orders/export',
		filter: 'status=confirmed'
	},
	{
		name: 'Due',
		url: '/payments/due?status=overdue',
		permissions: ['orders.payments.read', 'orders.payments.export'],
		reads: ['/api/v1/orders/receivables'],
		route: '/api/v1/orders/receivables/export',
		filter: 'status=overdue'
	},
	{
		name: 'Customers',
		url: '/payments/customers',
		permissions: ['orders.payments.read', 'orders.payments.export'],
		reads: ['/api/v1/orders/customer-accounts'],
		route: '/api/v1/orders/customer-accounts/export',
		filter: 'format=csv'
	},
	{
		name: 'Invoices',
		url: '/invoices?status=overdue',
		permissions: ['orders.invoices.read', 'orders.invoices.export'],
		reads: ['/api/v1/orders/invoices'],
		route: '/api/v1/orders/invoices/export',
		filter: 'status=overdue'
	},
	{
		name: 'Medicines',
		url: '/inventory/low',
		permissions: ['inventory.catalog.read', 'inventory.catalog.export'],
		reads: ['/api/v1/inventory/products'],
		route: '/api/v1/inventory/products/export',
		filter: 'low_stock=true'
	},
	{
		name: 'Batches',
		url: '/inventory/batches',
		permissions: ['inventory.stock.read', 'inventory.catalog.read', 'inventory.stock.export'],
		reads: ['/api/v1/inventory/batches'],
		route: '/api/v1/inventory/batches/export',
		filter: 'format=csv'
	},
	{
		name: 'Payables',
		url: '/purchase/payables',
		permissions: ['purchase.payments.read', 'purchase.payments.export'],
		reads: ['/api/v1/purchase/payables'],
		route: '/api/v1/purchase/payables/export',
		filter: 'format=csv'
	}
];

test.describe('list exports', () => {
	for (const list of LISTS) {
		test(`${list.name}: the filtered list is asked for and the file saved`, async ({ page }) => {
			await signInAsTier(page, { tier: 'tenant-user', permissions: list.permissions });
			if (list.name === 'Payables') {
				const none = { count: 0, amount_paise: 0 };
				await registerMocks([
					{
						method: 'GET',
						path: '/api/v1/purchase/payables/ageing-buckets',
						status: 200,
						body: {
							not_due: none,
							days_1_15: none,
							days_16_30: none,
							days_31_60: none,
							over_60: none,
							due_soon: none
						}
					}
				]);
			}
			await registerMocks([
				...list.reads.map((path) => ({
					method: 'GET' as const,
					path,
					status: 200,
					body: empty
				})),
				{ method: 'POST', path: list.route, status: 202, body: { id: ID } },
				...made
			]);
			await page.goto(list.url);
			await page.getByRole('button', { name: 'Export' }).click();
			const download = page.waitForEvent('download');
			await page.getByRole('menuitem', { name: 'CSV' }).click();
			const file = await download;
			expect(file.suggestedFilename()).toBe(FILE);
			const asked = (await listMockCalls()).find((c) => c.path === list.route)!;
			expect(asked.query).toContain(list.filter);
			expect(asked.query).toContain('format=csv');
			expect(asked.query).not.toMatch(/cursor|page_size/);
		});
	}
});

test.describe('the export notice', () => {
	const notice = () => ({
		...fakeNotification({ state: 'read', title: 'Your file is ready' }),
		category: 'export',
		target: { kind: 'export', id: ID }
	});

	async function choose(page: Page) {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['notifications.inbox.read']
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/notifications/unread-count',
				status: 200,
				body: { unread_count: 0 }
			},
			{
				method: 'GET',
				path: '/api/v1/notifications',
				status: 200,
				body: { ...empty, items: [notice()] }
			}
		]);
		await page.goto('/home');
		await page.locator('[data-slot="bell"]').click();
		await page
			.getByRole('button', { name: /Your file is ready/ })
			.first()
			.click();
	}

	test('choosing a ready notice downloads the file', async ({ page }) => {
		await registerMocks(made);
		const download = page.waitForEvent('download');
		await choose(page);
		const file = await download;
		expect(file.suggestedFilename()).toBe(FILE);
		expect(await readFile(await file.path(), 'utf8')).toBe('a,b\n');
	});

	test('a failed one says so', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/exports/${ID}`,
				status: 200,
				body: { status: 'failed', format: 'csv', file_name: FILE, rows: 0 }
			}
		]);
		await choose(page);
		await expect(page.getByText("We couldn't build your file. Export again.")).toBeVisible();
	});

	test('an expired one says so', async ({ page }) => {
		await registerMocks([
			made[0]!,
			{
				method: 'GET',
				path: `/api/v1/exports/${ID}/file`,
				status: 410,
				body: { error: 'export_expired' }
			}
		]);
		await choose(page);
		await expect(page.getByText('This file is no longer kept. Ask for it again.')).toBeVisible();
	});
});
