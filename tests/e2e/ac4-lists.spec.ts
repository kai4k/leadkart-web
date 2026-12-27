import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMock, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeReceiptRow } from '../support/fake/playwright.ts';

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
	const row = (n: number, over: Parameters<typeof fakeReceiptRow>[0] = {}) =>
		fakeReceiptRow({
			id: U(n),
			number: `RCT-000${n}`,
			customer_name: `Customer ${n}`,
			amount_paise: n * 100_000,
			cancelled_at: undefined,
			...over
		});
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
