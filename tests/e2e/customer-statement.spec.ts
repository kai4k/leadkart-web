import { expect, test } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fake, fakeInvoice } from '../support/fake/playwright';
import { CustomerStatementDto, StatementEntryDto } from '../../src/lib/api/generated/openapi-zod';

/** A customer's statement, opened from one of their invoices: the running balance, and the range on its document links. */

const ID = '00000000-0000-4000-8000-0000000000b1';
const LEAD = '00000000-0000-4000-8000-0000000000c1';
const invoice = fakeInvoice({ id: ID, customer_lead_id: LEAD, number_display: 'INV-0412' });

test('the statement shows the balance and prints the same range', async ({ page }) => {
	await signInAsTier(page, {
		tier: 'tenant-user',
		permissions: ['orders.invoices.read', 'orders.payments.read']
	});
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/orders/invoices',
			status: 200,
			body: { items: [], has_more: false, sort: 'issued_desc' }
		},
		{ method: 'GET', path: `/api/v1/orders/invoices/${ID}`, status: 200, body: invoice },
		{
			method: 'GET',
			path: `/api/v1/orders/customers/${LEAD}/statements`,
			status: 200,
			body: fake(CustomerStatementDto, {
				customer_lead_id: LEAD,
				customer_name: 'Sharma Medicals',
				from: '2026-04-01',
				to: '2026-12-24',
				opening_balance_paise: 0,
				total_debit_paise: 100000,
				total_credit_paise: 40000,
				closing_balance_paise: 60000,
				entries: [
					fake(StatementEntryDto, {
						date: '2026-05-02',
						kind: 'invoice',
						document_kind: 'invoice',
						document_id: ID,
						number: 'INV-0412',
						narration: 'Invoice',
						debit_paise: 100000,
						credit_paise: 0,
						balance_paise: 100000
					}),
					fake(StatementEntryDto, {
						date: '2026-05-09',
						kind: 'receipt',
						document_kind: 'receipt',
						document_id: '00000000-0000-4000-8000-0000000000d1',
						number: 'RCT-0007',
						narration: 'Receipt',
						debit_paise: 0,
						credit_paise: 40000,
						balance_paise: 60000
					})
				],
				open_bills: [],
				as_of: '2026-12-24T06:00:00Z'
			})
		}
	]);
	await page.goto(`/invoices/${ID}`);
	await page.getByRole('button', { name: 'Statement' }).click();

	const statement = page.getByTestId('statement');
	await expect(statement.getByTestId('statement-entries')).toContainText('RCT-0007');
	await expect(statement.getByTestId('statement-entries')).toContainText('Closing balance');
	await expect(statement.getByTestId('statement-entries')).toContainText('₹600.00 Dr');
	await expect(statement.getByRole('link', { name: 'Print' })).toHaveAttribute(
		'href',
		new RegExp(
			`/open/documents/customer-statement/${LEAD}\\?variant=print&from=2026-04-01&to=2026-12-24&ctx=`
		)
	);
});
