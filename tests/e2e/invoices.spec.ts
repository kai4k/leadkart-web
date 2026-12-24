import { expect, test } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeInvoice, fakeInvoiceRow } from '../support/fake/playwright';

/** The Invoices screen: filter by status, search, open one beside the list; hidden without the permission. */

const LIST = '/api/v1/orders/invoices';
const ID = '00000000-0000-4000-8000-0000000000b1';
test.beforeEach(async () => {
	await resetMock();
	const row = fakeInvoiceRow({
		id: ID,
		number_display: 'INV-0412',
		customer_name: 'Gupta Pharma',
		status: 'open'
	});
	const overdue = fakeInvoiceRow({
		id: '00000000-0000-4000-8000-0000000000b2',
		number_display: 'INV-0398',
		customer_name: 'Shah Medicos',
		status: 'overdue'
	});
	await registerMocks([
		{
			method: 'GET',
			path: LIST,
			status: 200,
			body: { items: [row, overdue], has_more: false, sort: 'issued_at:desc' }
		},
		{
			method: 'GET',
			path: LIST,
			query: { status: 'overdue' },
			status: 200,
			body: { items: [overdue], has_more: false, sort: 'issued_at:desc' }
		},
		{
			method: 'GET',
			path: `${LIST}/${ID}`,
			status: 200,
			body: fakeInvoice({ id: ID, number_display: 'INV-0412' })
		}
	]);
});

test.describe('Invoices', () => {
	test('filters by status, searches and opens an invoice beside the list', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: ['orders.invoices.read'] });
		await page.goto('/invoices?status=overdue');
		await page.waitForSelector('html[data-hydrated="true"]');
		const list = page.getByTestId('invoices-list');
		await expect(list.getByText('Shah Medicos')).toBeVisible();
		await expect(list.getByText('Gupta Pharma')).toHaveCount(0);

		await page.goto('/invoices');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.getByRole('searchbox', { name: 'Search by number or customer' }).fill('INV-0412');
		await expect
			.poll(async () => (await listMockCalls()).some((c) => c.query.includes('number=INV-0412')))
			.toBe(true);
		await list.getByText('Gupta Pharma').click();
		await expect(page).toHaveURL(`/invoices/${ID}`);
		const detail = page.getByTestId('invoice-detail');
		await expect(detail.getByText('INV-0412')).toBeVisible();
		await expect(detail.getByTestId('invoice-tax-lines')).toBeVisible();
		await expect(detail.getByTestId('document-actions')).toBeVisible();
	});

	test('is refused without orders.invoices.read', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: ['orders.orders.read'] });
		await page.goto('/invoices');
		await expect(page).toHaveURL('/home');
		expect((await listMockCalls()).filter((c) => c.path === LIST)).toHaveLength(0);
	});
});
