import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { listMockCalls, registerMock, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { SCREEN_SAMPLES } from './helpers/screens';
import {
	fakeCreatedNumber,
	fakeLead,
	fakeOpeningPayable,
	fakePage,
	fakeReceipt,
	fakeReceiptRow,
	fakeReceivable,
	fakePayable,
	fakePurchaseCreditApplication,
	fakePurchasePayment,
	fakePurchaseSupplier,
	fakeSupplierCredits
} from '../support/fake/playwright';

/**
 * Credit set against bills, on the supplier side: a payment's money on account is applied to a bill, the application is
 * listed on both records, undone with a reason (the bill owes again), against the mock Go API. The customer side and the
 * receipts are the same sheet and list (their specs follow with the Payments app).
 */

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SUPPLIER = U(0xc1);
const PAYMENT = U(0xd1);
const BILL = U(0xb1);
const APPLICATION = U(0xe1);
const P = '/api/v1/purchase';

const MANAGER = [
	'purchase.suppliers.read',
	'purchase.bills.read',
	'purchase.payments.read',
	'purchase.payments.record'
];

const payment = (onAccount: number) =>
	fakePurchasePayment({
		id: PAYMENT,
		number: 'PAY-0007',
		supplier_id: SUPPLIER,
		supplier_name: 'Sun Pharma',
		amount_paise: 500_000,
		on_account_paise: onAccount,
		applied_paise: 500_000 - onAccount,
		cancelled_at: null,
		cancel_reason: ''
	});
const owing = fakePayable({
	kind: 'bill',
	id: BILL,
	number: 'PB-0002',
	invoice_no: 'INV-2',
	supplier_id: SUPPLIER,
	supplier_name: 'Sun Pharma',
	due_on: '2026-12-30',
	outstanding_paise: 300_000,
	review: 'ok'
});
const fakeApplication = (over: Record<string, unknown> = {}) =>
	fakePurchaseCreditApplication({
		id: APPLICATION,
		party_id: SUPPLIER,
		source_kind: 'payment',
		source_id: PAYMENT,
		source_number: 'PAY-0007',
		target_kind: 'bill',
		target_id: BILL,
		target_number: 'PB-0002',
		amount_paise: 300_000,
		applied_on: '2026-12-10',
		reverses_id: undefined,
		reversed_by_id: undefined,
		reason: '',
		created_by_support: true,
		created_by_membership_id: undefined,
		...over
	} as never);
const listOf = (...items: unknown[]) => ({ items, has_more: false, sort: 'created:desc' });
/** The Supplier payments list: Go says the sort it applied (paid last first by default). */
const paymentsOf = (...items: unknown[]) => ({ ...listOf(...items), sort: 'date:desc' });
const applicationsOf = (query: Record<string, string>, ...items: unknown[]) => ({
	method: 'GET' as const,
	path: `${P}/credit-applications`,
	query,
	status: 200,
	body: listOf(...items)
});

test.describe('apply credit (supplier)', () => {
	test('a payment’s money on account is set against a bill, listed, then undone with a reason', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await registerMocks([
			{ method: 'GET', path: `${P}/payments/${PAYMENT}`, status: 200, body: payment(500_000) },
			{ method: 'GET', path: `${P}/payments`, status: 200, body: paymentsOf(payment(500_000)) },
			applicationsOf({ source_id: PAYMENT }),
			{ method: 'GET', path: `${P}/payables`, status: 200, body: listOf(owing) },
			{ method: 'POST', path: `${P}/credit-applications`, status: 200, body: payment(200_000) }
		]);
		await page.goto(`/purchase/payments/${PAYMENT}`);
		const pane = page.getByTestId('supplier-payment-detail');
		await expect(pane.getByText('Nothing yet')).toBeVisible();

		await pane.getByRole('button', { name: 'Apply credit' }).click();
		const sheet = page.getByRole('dialog', { name: 'Apply credit' });
		await expect(
			sheet.getByText('Payment PAY-0007 · Sun Pharma · ₹5,000.00 to apply')
		).toBeVisible();
		await sheet.getByRole('button', { name: 'Settle oldest first' }).click();
		await expect(sheet.getByLabel('Set against this bill')).toHaveValue('3000');

		// the answer is the source: the applications are read again and list the new one
		await registerMocks([
			{ method: 'GET', path: `${P}/payments/${PAYMENT}`, status: 200, body: payment(200_000) },
			applicationsOf({ source_id: PAYMENT }, fakeApplication())
		]);
		await sheet.getByRole('button', { name: 'Apply', exact: true }).click();
		await expect(sheet).toBeHidden();
		const row = pane.getByTestId('credit-application');
		await expect(row).toContainText('Bill PB-0002');
		await expect(row).toContainText('₹3,000.00');
		await expect(row).toContainText('LeadKart support');

		const sent = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path === `${P}/credit-applications`
		);
		expect(JSON.parse(sent?.body ?? '{}')).toEqual({
			party_id: SUPPLIER,
			source_kind: 'payment',
			source_id: PAYMENT,
			applications: [{ target_kind: 'bill', target_id: BILL, amount_paise: 300_000 }]
		});

		// undo it, with a reason: the application stays, struck through, and the money is on account again
		await registerMock({
			method: 'POST',
			path: `${P}/credit-applications/${APPLICATION}/reversals`,
			status: 200,
			body: payment(500_000)
		});
		await row.getByRole('button', { name: 'Undo' }).click();
		const dialog = page.getByRole('alertdialog', { name: 'Undo this?' });
		await expect(dialog.getByText('The bill will owe ₹3,000.00 again.')).toBeVisible();
		await registerMocks([
			{ method: 'GET', path: `${P}/payments/${PAYMENT}`, status: 200, body: payment(500_000) },
			applicationsOf(
				{ source_id: PAYMENT },
				fakeApplication({
					id: U(0xe2),
					reverses_id: APPLICATION,
					reason: 'Entered on the wrong bill',
					applied_on: '2026-12-11'
				}),
				fakeApplication({ reversed_by_id: U(0xe2) })
			)
		]);
		await dialog.getByLabel(/Reason/).fill('Entered on the wrong bill');
		await dialog.getByRole('button', { name: 'Undo' }).click();
		await expect(dialog).toBeHidden();
		await expect(pane.getByTestId('credit-application')).toHaveCount(1);
		await expect(pane.getByText(/Undone 11 Dec 2026/)).toBeVisible();
		await expect(pane.getByText(/Entered on the wrong bill/)).toBeVisible();
		await expect(pane.getByRole('button', { name: 'Undo' })).toHaveCount(0);
		await expect(pane.getByRole('button', { name: 'Apply credit' })).toBeVisible();
		const undo = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path.endsWith('/reversals')
		);
		expect(JSON.parse(undo?.body ?? '{}')).toEqual({ reason: 'Entered on the wrong bill' });
	});

	test('a refusal on the bill is said on its line and what was typed stays', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await registerMocks([
			{ method: 'GET', path: `${P}/payments/${PAYMENT}`, status: 200, body: payment(500_000) },
			{ method: 'GET', path: `${P}/payments`, status: 200, body: paymentsOf(payment(500_000)) },
			applicationsOf({ source_id: PAYMENT }),
			{ method: 'GET', path: `${P}/payables`, status: 200, body: listOf(owing) },
			{
				method: 'POST',
				path: `${P}/credit-applications`,
				status: 409,
				body: {
					error: 'exceeds_outstanding',
					message: 'more than the bill owes',
					errors: { 'applications[0].amount_paise': ['exceeds_outstanding'] }
				}
			}
		]);
		await page.goto(`/purchase/payments/${PAYMENT}`);
		await page
			.getByTestId('supplier-payment-detail')
			.getByRole('button', { name: 'Apply credit' })
			.click();
		const sheet = page.getByRole('dialog', { name: 'Apply credit' });
		await sheet.getByLabel('Set against this bill').fill('1000');
		await sheet.getByRole('button', { name: 'Apply', exact: true }).click();
		await expect(sheet.getByText('That is more than the bill still owes.')).toBeVisible();
		await expect(sheet.getByLabel('Set against this bill')).toHaveValue('1000');
		await expect(sheet).toBeVisible();
	});

	test('an opening credit is applied, and an owing opening bill lists what paid it', async ({
		page
	}) => {
		const OPENING = U(0xf1);
		const OWING_OPENING = U(0xf2);
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		const fakeOpening = (id: string, over: Record<string, unknown>) =>
			fakeOpeningPayable({
				id,
				supplier_id: SUPPLIER,
				supplier_name: 'Sun Pharma',
				number: '',
				missing_fields: [],
				...over
			} as never);
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/opening-payables/${OPENING}`,
				status: 200,
				body: fakeOpening(OPENING, {
					kind: 'on_account',
					open_paise: -80_000,
					outstanding_paise: -80_000
				})
			},
			{
				method: 'GET',
				path: `${P}/opening-payables/${OWING_OPENING}`,
				status: 200,
				body: fakeOpening(OWING_OPENING, {
					kind: 'bill',
					number: 'OB-1',
					open_paise: 120_000,
					outstanding_paise: 120_000
				})
			},
			applicationsOf({ source_id: OPENING }),
			applicationsOf(
				{ target_id: OWING_OPENING },
				fakeApplication({
					source_kind: 'opening',
					source_number: '',
					target_kind: 'opening',
					target_id: OWING_OPENING,
					target_number: 'OB-1'
				})
			),
			{ method: 'GET', path: `${P}/payables`, status: 200, body: listOf(owing) }
		]);
		await page.goto(`/purchase/payables/opening/${OPENING}`);
		const pane = page.getByTestId('opening-payable-detail');
		await pane.getByRole('button', { name: 'Apply credit' }).click();
		await expect(
			page
				.getByRole('dialog', { name: 'Apply credit' })
				.getByText('Opening balance · Sun Pharma · ₹800.00 to apply')
		).toBeVisible();
		await page.keyboard.press('Escape');

		await page.goto(`/purchase/payables/opening/${OWING_OPENING}`);
		const owingPane = page.getByTestId('opening-payable-detail');
		await expect(owingPane.getByText('Paid by')).toBeVisible();
		await expect(owingPane.getByTestId('credit-application')).toContainText('Opening balance');
		await expect(owingPane.getByRole('button', { name: 'Apply credit' })).toHaveCount(0);
	});
});

test.describe('cancel a supplier payment', () => {
	test('is asked a reason, then the payment stays in the list struck through and offers nothing', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		const cancelled = fakePurchasePayment({
			...payment(0),
			cancelled_at: '2026-12-11T10:00:00Z',
			cancel_reason: 'keyed on the wrong supplier'
		});
		await registerMocks([
			{ method: 'GET', path: `${P}/payments/${PAYMENT}`, status: 200, body: payment(0) },
			{ method: 'GET', path: `${P}/payments`, status: 200, body: paymentsOf(payment(0)) },
			applicationsOf({ source_id: PAYMENT }),
			{
				method: 'POST',
				path: `${P}/payments/${PAYMENT}/cancellations`,
				status: 200,
				body: cancelled
			}
		]);
		await page.goto(`/purchase/payments/${PAYMENT}`);
		const pane = page.getByTestId('supplier-payment-detail');
		await pane.getByRole('button', { name: 'Cancel payment' }).click();
		const dialog = page.getByRole('alertdialog');
		await expect(
			dialog.getByText('The bills it paid will owe again. The payment keeps its number.')
		).toBeVisible();
		await dialog.getByRole('textbox').fill('keyed on the wrong supplier');

		await registerMocks([
			{ method: 'GET', path: `${P}/payments/${PAYMENT}`, status: 200, body: cancelled },
			{ method: 'GET', path: `${P}/payments`, status: 200, body: paymentsOf(cancelled) }
		]);
		await dialog.getByRole('button', { name: 'Cancel payment' }).click();
		await expect(dialog).toBeHidden();
		await expect(pane.getByText('keyed on the wrong supplier')).toBeVisible();
		await expect(pane.locator('[data-part="footer"] button')).toHaveCount(0);
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/cancellations'));
		expect(JSON.parse(sent?.body ?? '{}')).toEqual({ reason: 'keyed on the wrong supplier' });
	});
});

test.describe('a supplier’s credit to apply', () => {
	test('shows as a tray in the supplier’s pane, a warning with an overdue bill, and opens the sheet on a credit', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		const supplier = fakePurchaseSupplier({
			id: SUPPLIER,
			name: 'Sun Pharma',
			missing_fields: [],
			on_account_paise: 800_000
		});
		await registerMocks([
			{ method: 'GET', path: `${P}/suppliers`, status: 200, body: listOf(supplier) },
			{ method: 'GET', path: `${P}/suppliers/${SUPPLIER}`, status: 200, body: supplier },
			{
				method: 'GET',
				path: `${P}/suppliers/${SUPPLIER}/ledger-entries`,
				status: 200,
				body: listOf()
			},
			{
				method: 'GET',
				path: `${P}/suppliers/${SUPPLIER}/credits`,
				status: 200,
				body: fakeSupplierCredits({
					credit_to_apply_paise: 800_000,
					credits: [
						{
							source_kind: 'payment',
							source_id: PAYMENT,
							number: 'PAY-0007',
							date: '2026-11-07',
							available_paise: 500_000,
							settling: false
						},
						{
							source_kind: 'opening',
							source_id: U(0xf1),
							number: '',
							date: '2026-04-01',
							available_paise: 300_000,
							settling: false
						}
					]
				})
			},
			{
				method: 'GET',
				path: `${P}/payables`,
				status: 200,
				body: listOf(fakePayable({ ...owing, days_past_due: 9 }))
			}
		]);
		await page.goto(`/purchase/suppliers/${SUPPLIER}`);
		const tray = page.getByTestId('credit-to-apply');
		await expect(tray).toContainText('Credit to apply ₹8,000.00');
		await expect(tray).toContainText('Opening credit');
		await expect(tray).toContainText('₹5,000.00 left');
		await expect(tray).toContainText('Some bills are overdue');
		await tray.getByRole('button', { name: 'Apply credit' }).first().click();
		await expect(
			page
				.getByRole('dialog', { name: 'Apply credit' })
				.getByText('Payment PAY-0007 · Sun Pharma · ₹5,000.00 to apply')
		).toBeVisible();
	});
});

// ── The customer side: a receipt over two bills, by keyboard, and the surfaces at every screen ─────────────────────────

const O = '/api/v1/orders';
const LEAD = U(0xa1);
const RECEIPT = U(0xa2);
const CUSTOMER = [
	'orders.payments.read',
	'orders.payments.record',
	'orders.orders.read',
	'crm.leads.read'
];
const invoice = (n: number, outstanding: number, issued: string) =>
	fakeReceivable({
		document_id: U(0x700 + n),
		document_kind: 'invoice',
		invoice_number: `INV-${n}`,
		customer_lead_id: LEAD,
		customer_name: 'Sharma Medicos',
		issued_at: `${issued}T10:00:00+05:30`,
		due_on: '2026-12-30',
		outstanding_paise: outstanding,
		settling: false
	});
const receiptsOf = (...items: unknown[]) => ({ items, has_more: false, sort: 'date:desc' });
const receiptRow = fakeReceiptRow({
	id: RECEIPT,
	number: 'RCT-0007',
	customer_name: 'Sharma Medicos',
	amount_paise: 80_000,
	cancelled_at: undefined
} as never);
const receiptDto = fakeReceipt({
	...receiptRow,
	customer_lead_id: LEAD,
	on_account_paise: 80_000,
	refunded_paise: 0,
	earmark: 'none',
	stalled: false,
	order_effect: null,
	refunds: [],
	cancel: { order_choices: [] }
} as never);
const customerReads = [
	{ method: 'GET' as const, path: `${O}/receipts`, status: 200, body: receiptsOf(receiptRow) },
	{ method: 'GET' as const, path: `${O}/receipts/${RECEIPT}`, status: 200, body: receiptDto },
	{ method: 'GET' as const, path: `${O}/credit-applications`, status: 200, body: listOf() }
];

test.describe('a receipt over two bills', () => {
	const serveCustomer = async () =>
		registerMocks([
			{ method: 'GET', path: `${O}/receipts`, status: 200, body: receiptsOf() },
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: fakePage(
					(i) =>
						fakeLead({
							id: LEAD,
							contact_name: 'Sharma Medicos',
							phone_e164: `+9198765432${10 + i}`
						}),
					1,
					{
						sort: 'created:desc'
					}
				)
			},
			{
				method: 'GET',
				path: `${O}/receivables`,
				query: { customer_lead_id: LEAD },
				status: 200,
				body: listOf(invoice(1, 60_000, '2026-11-01'), invoice(2, 50_000, '2026-11-20'))
			}
		]);
	const pickCustomer = async (page: Page) => {
		await page.getByRole('button', { name: 'Record receipt' }).first().click();
		const sheet = page.getByRole('dialog', { name: 'Record receipt' });
		await sheet.getByRole('combobox', { name: /Customer/ }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Sha', { delay: 30 });
		await page.getByRole('option', { name: /Sharma Medicos/ }).click();
		return sheet;
	};

	test('settles oldest first, one bill is edited, the rest stays on account', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: CUSTOMER });
		await serveCustomer();
		await registerMock({
			method: 'POST',
			path: `${O}/receipts`,
			status: 201,
			body: fakeCreatedNumber({ id: RECEIPT, number: 'RCT-0007' })
		});
		await page.goto('/payments/receipts');
		const sheet = await pickCustomer(page);
		await sheet.getByLabel('Amount').first().fill('1000');
		await sheet.getByRole('button', { name: 'Settle oldest first' }).click();
		const lines = sheet.getByTestId('payment-allocations');
		await expect(lines.getByRole('spinbutton').nth(0)).toHaveValue('600');
		await expect(lines.getByRole('spinbutton').nth(1)).toHaveValue('400');
		await lines.getByRole('spinbutton').nth(1).fill('300');
		await sheet.getByRole('button', { name: 'Record receipt' }).last().click();
		await expect(page.getByText('Receipt RCT-0007 recorded')).toBeVisible();
		const sent = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path === `${O}/receipts`
		);
		expect(JSON.parse(sent?.body ?? '{}')).toMatchObject({
			customer_lead_id: LEAD,
			amount_paise: 100_000,
			applications: [
				{ target_kind: 'invoice', target_id: U(0x701), amount_paise: 60_000 },
				{ target_kind: 'invoice', target_id: U(0x702), amount_paise: 30_000 }
			]
		});
	});

	test('a refusal on the second bill is said on that bill', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: CUSTOMER });
		await serveCustomer();
		await registerMock({
			method: 'POST',
			path: `${O}/receipts`,
			status: 409,
			body: {
				error: 'exceeds_outstanding',
				message: 'more than the bill owes',
				errors: { 'applications[1].amount_paise': ['exceeds_outstanding'] }
			}
		});
		await page.goto('/payments/receipts');
		const sheet = await pickCustomer(page);
		await sheet.getByLabel('Amount').first().fill('1000');
		await sheet.getByRole('button', { name: 'Settle oldest first' }).click();
		await sheet.getByRole('button', { name: 'Record receipt' }).last().click();
		const lines = sheet.getByTestId('payment-allocations');
		await expect(lines.getByText('That is more than the bill still owes.')).toHaveCount(1);
		await expect(lines.getByRole('spinbutton').nth(1)).toHaveValue('400');
	});
});

test.describe('by keyboard only', () => {
	test('apply credit: open, settle oldest first, apply', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await registerMocks([
			{ method: 'GET', path: `${P}/payments/${PAYMENT}`, status: 200, body: payment(500_000) },
			{ method: 'GET', path: `${P}/payments`, status: 200, body: paymentsOf(payment(500_000)) },
			applicationsOf({ source_id: PAYMENT }),
			{ method: 'GET', path: `${P}/payables`, status: 200, body: listOf(owing) },
			{ method: 'POST', path: `${P}/credit-applications`, status: 200, body: payment(200_000) }
		]);
		await page.goto(`/purchase/payments/${PAYMENT}`);
		const pane = page.getByTestId('supplier-payment-detail');
		await pane.getByRole('button', { name: 'Apply credit' }).focus();
		await page.keyboard.press('Enter');
		const sheet = page.getByRole('dialog', { name: 'Apply credit' });
		await expect(sheet).toBeVisible();
		await sheet.getByRole('button', { name: 'Settle oldest first' }).focus();
		await page.keyboard.press('Enter');
		await expect(sheet.getByLabel('Set against this bill')).toHaveValue('3000');
		await sheet.getByRole('button', { name: 'Apply', exact: true }).focus();
		await page.keyboard.press('Enter');
		await expect(sheet).toBeHidden();
		const sent = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path === `${P}/credit-applications`
		);
		expect(JSON.parse(sent?.body ?? '{}').applications).toEqual([
			{ target_kind: 'bill', target_id: BILL, amount_paise: 300_000 }
		]);
	});
});

test.describe('the surfaces fit', () => {
	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: the Receipts view and a receipt with its cancel dialog: ${screen.promise}`, async ({
			page
		}) => {
			await signInAsTier(page, { tier: 'tenant-admin', permissions: CUSTOMER });
			await registerMocks(customerReads);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await page.goto('/payments/receipts');
			await screen.expectScreen(page, page.getByTestId('receipts-list'));
			await page.goto(`/payments/receipts/${RECEIPT}`);
			await screen.expectScreen(page, page.getByTestId('receipt-detail'));
			await page
				.getByTestId('receipt-detail')
				.getByRole('button', { name: 'Cancel receipt' })
				.click();
			await expect(page.getByRole('dialog', { name: 'Cancel RCT-0007' })).toBeVisible();
			await screen.expectScreen(page, page.getByTestId('receipt-detail'));
		});

		test(`${screen.name}: a supplier payment with its apply sheet: ${screen.promise}`, async ({
			page
		}) => {
			await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
			await registerMocks([
				{ method: 'GET', path: `${P}/payments/${PAYMENT}`, status: 200, body: payment(500_000) },
				{ method: 'GET', path: `${P}/payments`, status: 200, body: paymentsOf(payment(500_000)) },
				applicationsOf({ source_id: PAYMENT }),
				{ method: 'GET', path: `${P}/payables`, status: 200, body: listOf(owing) }
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await page.goto(`/purchase/payments/${PAYMENT}`);
			const pane = page.getByTestId('supplier-payment-detail');
			await screen.expectScreen(page, pane);
			await pane.getByRole('button', { name: 'Apply credit' }).click();
			await expect(page.getByRole('dialog', { name: 'Apply credit' })).toBeVisible();
			await screen.expectScreen(page, pane);
		});
	}
});
