import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMock, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import {
	fakePurchasePayment,
	fakePurchaseSupplier,
	fakeReceiptRow
} from '../support/fake/playwright.ts';

/**
 * The Receipts list (Payments) and the Supplier payments list (Purchase) on the shared list framework: Go's sorts and
 * filters ride the query, the sort Go applied is shown, a search Go finds too broad says so in words, and a filter that
 * matches nothing offers Clear filters. Every fixture is a Go contract answer.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const queryOf = async (path: string) => {
	const call = (await listMockCalls()).filter((c) => c.method === 'GET' && c.path === path).at(-1);
	return new URLSearchParams(call?.query ?? '');
};

test.describe('receipts list', () => {
	const PATH = '/api/v1/orders/receipts';
	const open = async (page: Page, url = '/payments/receipts') => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['orders.payments.read', 'orders.orders.read', 'crm.leads.read']
		});
		await page.goto(url);
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	};
	const row = (n: number, over: Record<string, unknown> = {}) =>
		fakeReceiptRow({
			id: U(n),
			number: `RCT-000${n}`,
			customer_name: `Customer ${n}`,
			amount_paise: n * 100_000,
			cancelled_at: undefined,
			...over
		} as never);
	const serve = (sort = 'date:desc', ...items: unknown[]) =>
		registerMock({
			method: 'GET',
			path: PATH,
			// a sort other than the default is what Go answers a request that names it
			...(sort === 'date:desc' ? {} : { query: { sort } }),
			status: 200,
			body: { items, has_more: false, sort }
		});

	test('asks Go for the default sort, then the sort picked, and shows the one Go applied', async ({
		page
	}) => {
		await serve('date:desc', row(1), row(2));
		await open(page);
		const list = page.getByTestId('receipts-list');
		await expect(list.getByText('RCT-0001')).toBeVisible();
		expect((await queryOf(PATH)).get('sort')).toBe('date:desc');

		await serve('amount:desc', row(2), row(1));
		await page.getByRole('button', { name: /^Sort:/ }).click();
		await page.getByRole('menu').getByRole('menuitemradio', { name: 'Largest first' }).click();
		await expect(page).toHaveURL(/[?&]sort=amount%3Adesc/);
		await expect.poll(async () => (await queryOf(PATH)).get('sort')).toBe('amount:desc');
		await expect(page.getByRole('button', { name: /Sort/ })).toContainText('Sort: Largest first');
	});

	test('sends the filters and the search as Go names them', async ({ page }) => {
		await serve('date:desc', row(1));
		await open(
			page,
			'/payments/receipts?status=cancelled&status=held&method=neft&received_from=2026-12-01&received_to=2026-12-31'
		);
		await expect(page.getByTestId('receipts-list').getByText('RCT-0001')).toBeVisible();
		const q = await queryOf(PATH);
		expect(q.getAll('status')).toEqual(['cancelled', 'held']);
		expect(q.getAll('method')).toEqual(['neft']);
		expect(q.get('received_from')).toBe('2026-12-01');
		expect(q.get('received_to')).toBe('2026-12-31');

		await page.getByRole('searchbox').fill('RCT-00');
		await expect.poll(async () => (await queryOf(PATH)).get('q')).toBe('RCT-00');
	});

	test('a search Go finds too broad says to type more, and a filter with no match offers Clear filters', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: PATH,
				status: 200,
				body: { items: [row(1)], has_more: false, sort: 'date:desc' }
			},
			{
				method: 'GET',
				path: PATH,
				query: { q: 'RC' },
				status: 400,
				body: { error: 'search_too_broad', message: 'too many' }
			}
		]);
		await open(page);
		await expect(page.getByTestId('receipts-list').getByText('RCT-0001')).toBeVisible();
		await page.getByRole('searchbox').fill('RC');
		await expect(
			page.getByText('That matches too many records. Type more to narrow it.')
		).toBeVisible();
	});

	test('a filter with no match says so and Clear filters brings the list back', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: PATH,
				status: 200,
				body: { items: [row(1)], has_more: false, sort: 'date:desc' }
			},
			{
				method: 'GET',
				path: PATH,
				query: { status: 'cancelled' },
				status: 200,
				body: { items: [], has_more: false, sort: 'date:desc' }
			}
		]);
		await open(page, '/payments/receipts?status=cancelled');
		await expect(page.getByText('No receipt matches')).toBeVisible();
		await page.getByRole('button', { name: 'Clear filters' }).click();
		await expect(page).not.toHaveURL(/status=/);
		await expect(page.getByTestId('receipts-list').getByText('RCT-0001')).toBeVisible();
	});

	// Go 5az: a scan budget may answer a page of no rows with `has_more`; the list searches on by itself, never "No receipt matches"
	test('searches past an empty page that has more, and never says "No receipt matches" meanwhile', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: PATH,
				status: 200,
				body: { items: [], has_more: true, next_cursor: 'Y3Vyc29yMg', sort: 'date:desc' }
			},
			{
				method: 'GET',
				path: PATH,
				query: { cursor: 'Y3Vyc29yMg' },
				status: 200,
				body: { items: [row(1)], has_more: false, sort: 'date:desc' }
			}
		]);
		await open(page);
		await expect(page.getByTestId('receipts-list').getByText('RCT-0001')).toBeVisible();
		await expect(page.getByText('No receipt matches')).toHaveCount(0);
		const cursors = (await listMockCalls())
			.filter((c) => c.method === 'GET' && c.path === PATH)
			.map((c) => new URLSearchParams(c.query ?? '').get('cursor'));
		expect(cursors).toEqual([null, 'Y3Vyc29yMg']);
	});
});

test.describe('supplier payments list', () => {
	const PATH = '/api/v1/purchase/payments';
	const SUPPLIER = U(70);
	const open = async (page: Page, url = '/purchase/payments') => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['purchase.payments.read', 'purchase.suppliers.read']
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/purchase/suppliers/options',
			status: 200,
			body: { items: [fakePurchaseSupplier({ id: SUPPLIER, name: 'Sun Pharma' })] }
		});
		await page.goto(url);
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	};
	const row = (n: number, over: Record<string, unknown> = {}) =>
		fakePurchasePayment({
			id: U(n),
			number: `PAY-000${n}`,
			supplier_id: SUPPLIER,
			supplier_name: 'Sun Pharma',
			amount_paise: n * 100_000,
			on_account_paise: 0,
			cancelled_at: null,
			...over
		} as never);
	const serve = (sort = 'date:desc', ...items: unknown[]) =>
		registerMock({
			method: 'GET',
			path: PATH,
			// a sort other than the default is what Go answers a request that names it
			...(sort === 'date:desc' ? {} : { query: { sort } }),
			status: 200,
			body: { items, has_more: false, sort }
		});

	test('is newest paid first, and a sort picked is what Go is asked for', async ({ page }) => {
		await serve('date:desc', row(1), row(2));
		await open(page);
		const list = page.getByTestId('purchase-list');
		await expect(list.getByText('PAY-0001')).toBeVisible();
		expect((await queryOf(PATH)).get('sort')).toBe('date:desc');
		await expect(page.getByRole('button', { name: /Sort/ })).toContainText('Sort: Paid last first');

		await serve('amount:asc', row(1), row(2));
		await page.getByRole('button', { name: /^Sort:/ }).click();
		await page.getByRole('menu').getByRole('menuitemradio', { name: 'Smallest first' }).click();
		await expect.poll(async () => (await queryOf(PATH)).get('sort')).toBe('amount:asc');
	});

	test('sends status, method, the paid days, the supplier and the search as Go names them', async ({
		page
	}) => {
		await serve('date:desc', row(1));
		await open(
			page,
			`/purchase/payments?status=unapplied&method=neft&method=cheque&paid_from=2026-12-01&paid_to=2026-12-31&supplier_id=${SUPPLIER}`
		);
		await expect(page.getByTestId('purchase-list').getByText('PAY-0001')).toBeVisible();
		const q = await queryOf(PATH);
		expect(q.getAll('status')).toEqual(['unapplied']);
		expect(q.getAll('method')).toEqual(['neft', 'cheque']);
		expect(q.get('paid_from')).toBe('2026-12-01');
		expect(q.get('paid_to')).toBe('2026-12-31');
		expect(q.get('supplier_id')).toBe(SUPPLIER);
		await page.getByRole('searchbox').fill('PAY-0');
		await expect.poll(async () => (await queryOf(PATH)).get('q')).toBe('PAY-0');
	});

	test('a search Go finds too broad says to type more', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: PATH,
				status: 200,
				body: { items: [row(1)], has_more: false, sort: 'date:desc' }
			},
			{
				method: 'GET',
				path: PATH,
				query: { q: 'Su' },
				status: 400,
				body: { error: 'search_too_broad', message: 'too many' }
			}
		]);
		await open(page);
		await expect(page.getByTestId('purchase-list').getByText('PAY-0001')).toBeVisible();
		await page.getByRole('searchbox').fill('Su');
		await expect(
			page.getByText('That matches too many records. Type more to narrow it.')
		).toBeVisible();
	});

	test('a filter with no match offers Clear filters', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: PATH,
				status: 200,
				body: { items: [row(1)], has_more: false, sort: 'date:desc' }
			},
			{
				method: 'GET',
				path: PATH,
				query: { status: 'cancelled' },
				status: 200,
				body: { items: [], has_more: false, sort: 'date:desc' }
			}
		]);
		await open(page, '/purchase/payments?status=cancelled');
		await expect(page.getByText('Nothing matches these filters')).toBeVisible();
		await page.getByRole('button', { name: 'Clear filters' }).click();
		await expect(page).not.toHaveURL(/status=/);
		await expect(page.getByTestId('purchase-list').getByText('PAY-0001')).toBeVisible();
	});
});
