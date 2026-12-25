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
	},
	{
		name: 'Quotations',
		url: '/orders/quotations',
		permissions: ['orders.orders.read', 'orders.quotations.read', 'orders.quotations.export'],
		reads: ['/api/v1/orders/quotations'],
		route: '/api/v1/orders/quotations/export',
		filter: 'format=csv'
	},
	{
		name: 'Follow-ups',
		url: '/leads/followups',
		permissions: ['crm.leads.read', 'crm.leads.export'],
		reads: ['/api/v1/crm/reminders'],
		route: '/api/v1/crm/reminders/export',
		filter: 'format=csv'
	},
	{
		name: 'Cheques',
		url: '/payments/to-deposit',
		permissions: ['orders.payments.read', 'orders.payments.export'],
		reads: ['/api/v1/orders/cheques'],
		route: '/api/v1/orders/cheques/export',
		filter: 'format=csv'
	},
	{
		name: 'Deposit slips',
		url: '/payments/slips',
		permissions: ['orders.payments.read', 'orders.payments.export', 'orders.cheques.reconcile'],
		reads: ['/api/v1/orders/deposit-slips', '/api/v1/company/bank-accounts'],
		route: '/api/v1/orders/deposit-slips/export',
		filter: 'format=csv'
	},
	{
		name: 'Receipts',
		url: '/payments/receipts',
		permissions: ['orders.payments.read', 'orders.payments.export'],
		reads: ['/api/v1/orders/receipts'],
		route: '/api/v1/orders/receipts/export',
		filter: 'format=csv'
	},
	{
		name: 'Purchase orders',
		url: '/purchase/orders',
		permissions: ['purchase.orders.read', 'purchase.orders.export'],
		reads: ['/api/v1/purchase/orders'],
		route: '/api/v1/purchase/orders/export',
		filter: 'format=csv'
	},
	{
		name: 'Goods receipts',
		url: '/purchase/receipts',
		permissions: ['purchase.orders.read', 'purchase.orders.export'],
		reads: ['/api/v1/purchase/goods-receipts'],
		route: '/api/v1/purchase/goods-receipts/export',
		filter: 'format=csv'
	},
	{
		name: 'Bills',
		url: '/purchase/bills',
		permissions: ['purchase.bills.read', 'purchase.bills.export'],
		reads: ['/api/v1/purchase/bills'],
		route: '/api/v1/purchase/bills/export',
		filter: 'format=csv'
	},
	{
		name: 'Debit notes',
		url: '/purchase/returns',
		permissions: ['purchase.bills.read', 'purchase.bills.export'],
		reads: ['/api/v1/purchase/debit-notes'],
		route: '/api/v1/purchase/debit-notes/export',
		filter: 'format=csv'
	},
	{
		name: 'Supplier payments',
		url: '/purchase/payments',
		permissions: ['purchase.payments.read', 'purchase.payments.export'],
		reads: ['/api/v1/purchase/payments'],
		route: '/api/v1/purchase/payments/export',
		filter: 'format=csv'
	},
	{
		name: 'Suppliers',
		url: '/purchase/suppliers',
		permissions: ['purchase.suppliers.read', 'purchase.suppliers.export'],
		reads: ['/api/v1/purchase/suppliers'],
		route: '/api/v1/purchase/suppliers/export',
		filter: 'format=csv'
	},
	{
		name: 'Materials',
		url: '/purchase/materials',
		permissions: ['purchase.materials.read', 'purchase.materials.export'],
		reads: ['/api/v1/purchase/materials'],
		route: '/api/v1/purchase/materials/export',
		filter: 'format=csv'
	},
	{
		name: 'Job work',
		url: '/purchase/job-work',
		permissions: ['purchase.jobwork.read', 'purchase.jobwork.export'],
		reads: ['/api/v1/purchase/job-work-challans', '/api/v1/purchase/job-work-balances'],
		route: '/api/v1/purchase/job-work-challans/export',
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
			if (list.name === 'Follow-ups') {
				await registerMocks([
					{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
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
			await page.getByRole('button', { name: 'Export', exact: true }).click();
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

test.describe('a refused export', () => {
	const refusals = [
		{ status: 429, error: 'export_pending_limit' },
		{ status: 422, error: 'export_too_large', max_rows: 1000 }
	];
	for (const { status, ...problem } of refusals) {
		test(`${problem.error} is said and no file saved`, async ({ page }) => {
			const list = LISTS[0]!;
			await signInAsTier(page, { tier: 'tenant-user', permissions: list.permissions });
			await registerMocks([
				{ method: 'GET', path: list.reads[0]!, status: 200, body: empty },
				{
					method: 'POST',
					path: list.route,
					status,
					body: problem
				}
			]);
			let saved = 0;
			page.on('download', () => saved++);
			await page.goto(list.url);
			await page.getByRole('button', { name: 'Export' }).click();
			await page.getByRole('menuitem', { name: 'CSV' }).click();
			await expect(page.locator('[data-sonner-toast]')).toBeVisible();
			expect(saved).toBe(0);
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
