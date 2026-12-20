import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { settleForScan } from './helpers/settle';
import { SCREEN_SAMPLES } from './helpers/screens';
import { stockBatch, stockId, stockPage, stockProduct } from './helpers/stock-fixtures';
import {
	fakeChallan,
	fakeDebitNote,
	fakeGoodsReceipt,
	fakePayable,
	fakePurchaseBill,
	fakePurchaseBillLine,
	fakePurchaseBillPreview,
	fakePurchaseMaterial,
	fakePurchaseOrder,
	fakePurchasePayment,
	fakeCreatedNumber
} from '../support/fake/playwright';

/**
 * The writes of Purchase, each through its own form, against the mock Go API: book goods in (the printed expiry month
 * goes as that month's last day), enter a bill from a receipt, return goods (only held-back units, GST and HSN on the
 * line, a short note with no batch), send material to a contract manufacturer, raise an order and get its PDF. The
 * filters of the lists, the fit of the two summary panes and the sheets under axe are here too.
 */

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ORDER_ID = U(0xa1);
const GRN_ID = U(0xa2);
const BILL_ID = U(0xb1);
const NOTE_ID = U(0xb2);
const CHALLAN_ID = U(0xb3);
const SUPPLIER_ID = U(0xc1);
const MAKER_ID = U(0xc2);
const MATERIAL_ID = U(0xe2);
const PRODUCT = 1;
const BATCH_HELD = 11;
const BATCH_FREE = 12;
const P = '/api/v1/purchase';
const INV = '/api/v1/inventory';

const PERMS = [
	'purchase.suppliers.read',
	'purchase.suppliers.manage',
	'purchase.orders.read',
	'purchase.orders.manage',
	'purchase.receipts.manage',
	'purchase.bills.read',
	'purchase.bills.manage',
	'purchase.payments.read',
	'purchase.payments.record',
	'purchase.materials.read',
	'purchase.jobwork.read',
	'purchase.jobwork.manage'
];

const page0 = { items: [], has_more: false };
const listOf = (...items: unknown[]) => ({ items, has_more: false });
const supplierOptions = {
	method: 'GET' as const,
	path: `${P}/suppliers/options`,
	status: 200,
	body: {
		items: [
			{
				id: SUPPLIER_ID,
				name: 'Sun Pharma',
				kind: 'manufacturer',
				state_code: '27',
				is_active: true
			},
			{
				id: MAKER_ID,
				name: 'Zenith Remedies',
				kind: 'manufacturer',
				state_code: '02',
				is_active: true
			}
		]
	}
};

const order = (over: Record<string, unknown> = {}) =>
	fakePurchaseOrder({
		id: ORDER_ID,
		number: 'PO-0001',
		supplier_id: SUPPLIER_ID,
		supplier_name: 'Sun Pharma',
		state: 'placed',
		expected_on: '2026-12-10',
		notes: 'Deliver to the godown gate',
		receipts: [],
		total_paise: 140_000,
		lines: [
			{
				line_no: 1,
				kind: 'product',
				item_id: stockId(PRODUCT),
				description: 'Paracip 500',
				gst_rate_bps: 1800,
				ordered_qty: 100,
				free_qty: 10,
				rate_paise: 1250,
				received_qty: 0,
				received_free_qty: 0
			}
		],
		...over
	});

const receipt = fakeGoodsReceipt({
	id: GRN_ID,
	number: 'GRN-0001',
	supplier_id: SUPPLIER_ID,
	supplier_name: 'Sun Pharma',
	supplier_ref: 'CH-118',
	billing: 'unbilled',
	bills: [],
	lines: [
		{
			line_no: 1,
			kind: 'product',
			item_id: stockId(PRODUCT),
			description: 'Paracip 500',
			po_line_no: 1,
			gst_rate_bps: 1800,
			mrp_paise: 2999,
			rate_paise: 1250,
			received_qty: 100,
			free_qty: 0,
			rejected_qty: 0,
			billed_qty: 0,
			batch_number: 'B-77'
		}
	]
});

const footer = (page: Page, testId: string) =>
	page.getByTestId(testId).locator('[data-slot="action-footer"]');

/** Types a date into the first date field under `scope` (day, month, year; the segments take the digits). */
async function typeDate(scope: ReturnType<Page['locator']>, page: Page, digits: string) {
	await scope
		.locator('[data-slot="date-field-input"]')
		.first()
		.locator('[data-segment]:not([data-segment="literal"])')
		.first()
		.click();
	await page.keyboard.type(digits);
}

/** The batch, dates and MRP of the one medicine line of the goods-in sheet. */
async function fillBatchLine(page: Page, sheet: ReturnType<Page['locator']>) {
	const row = sheet.getByTestId('receipt-lines-row');
	await row.getByLabel('Batch number').fill('B-77');
	await typeDate(row, page, '01092026');
	await row.getByLabel('Expiry (as printed)').fill('02/2028');
	await row.getByLabel('MRP').fill('29.99');
	await row.getByLabel('MRP').press('Tab');
}

const lastSentTo = async (path: string) => {
	const call = (await listMockCalls()).findLast((c) => c.path === path && c.body);
	return JSON.parse(call?.body ?? '{}');
};
const sentTo = async (path: string, method = 'POST') => {
	const call = (await listMockCalls()).find(
		(c) => c.method === method && c.path === path && c.body
	);
	return JSON.parse(call?.body ?? '{}');
};

test.describe('Purchase writes', () => {
	test.beforeEach(async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMS });
		// a document's detail reads what was set against it: nothing unless a test serves some
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/credit-applications`,
				status: 200,
				body: { items: [], has_more: false }
			}
		]);
	});

	test('goods in: a medicine needs its batch fields, and the expiry month goes as its last day', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: `${P}/orders`, status: 200, body: listOf(order()) },
			{ method: 'GET', path: `${P}/orders/${ORDER_ID}`, status: 200, body: order() },
			supplierOptions,
			{
				method: 'POST',
				path: `${P}/goods-receipts`,
				status: 201,
				body: fakeCreatedNumber({ id: GRN_ID, number: 'GRN-0001' })
			},
			{ method: 'GET', path: `${P}/goods-receipts`, status: 200, body: page0 },
			{ method: 'GET', path: `${P}/goods-receipts/${GRN_ID}`, status: 200, body: receipt }
		]);
		await page.goto(`/purchase/orders/${ORDER_ID}`);
		await footer(page, 'purchase-order-detail')
			.getByRole('button', { name: 'Receive goods' })
			.click();
		const sheet = page.getByRole('dialog', { name: 'Book goods in' });
		await sheet.getByLabel("Supplier's challan or invoice no.").fill('CH-118');
		// the batch fields are asked for before anything is sent
		await sheet.getByRole('button', { name: 'Book goods in' }).click();
		await expect(sheet.getByText(/Each medicine needs its batch number/)).toBeVisible();
		expect(
			(await listMockCalls()).some((c) => c.method === 'POST' && c.path === `${P}/goods-receipts`)
		).toBe(false);

		await fillBatchLine(page, sheet);
		await sheet.getByRole('button', { name: 'Book goods in' }).click();
		// booked from the order it is against: the sheet closes and the new receipt opens, so Go's answer is watched
		await expect(sheet).toBeHidden();
		await expect(page).toHaveURL(new RegExp(`/purchase/receipts/${GRN_ID}$`));
		await expect(page.getByTestId('receipt-status')).toHaveText('Received');

		const body = await sentTo(`${P}/goods-receipts`);
		expect(body).toMatchObject({ supplier_id: SUPPLIER_ID, purchase_order_id: ORDER_ID });
		expect(body.lines[0]).toMatchObject({
			kind: 'product',
			item_id: stockId(PRODUCT),
			po_line_no: 1,
			batch_number: 'B-77',
			mfg_date: '2026-09-01',
			// the printed month is February 2028 (a leap year): Go takes only the month's last day
			expiry_date: '2028-02-29',
			mrp_paise: 2999,
			received_qty: 100
		});
	});

	// NumberInput marks text it cannot read after the form has seen the key or the focus leave: only a browser shows it
	for (const key of ['Tab', 'Enter']) {
		test(`totals are out of date when ${key} leaves a number that cannot be read`, async ({
			page
		}) => {
			const sheet = await openBill(page);
			const totals = sheet.getByTestId('bill-preview');
			await expect(totals).toContainText('1,475.00');
			const tcs = sheet.getByRole('spinbutton', { name: 'TCS' });
			await tcs.fill('7x');
			await tcs.press(key);
			await expect(tcs).toHaveAttribute('data-unreadable', 'true');
			await expect(totals).toContainText('Out of date');
		});
	}

	test('the stepper on an unreadable number makes the totals current again', async ({ page }) => {
		const sheet = await openBill(page);
		const totals = sheet.getByTestId('bill-preview');
		await expect(totals).toContainText('1,475.00');
		const tcs = sheet.getByRole('spinbutton', { name: 'TCS' });
		await tcs.fill('7x');
		await sheet.getByLabel("Supplier's invoice number").click();
		await expect(totals).toContainText('Out of date');
		await tcs.locator('../..').getByRole('button', { name: 'Increment' }).click();
		await expect(tcs).not.toHaveAttribute('data-unreadable', 'true');
		await expect(sheet).not.toContainText('Out of date');
	});

	/** The bill's mocks, and the sheet opened on the receipt. */
	async function openBill(page: Page) {
		await registerMocks([
			{ method: 'GET', path: `${P}/goods-receipts`, status: 200, body: listOf(receipt) },
			{ method: 'GET', path: `${P}/goods-receipts/${GRN_ID}`, status: 200, body: receipt },
			supplierOptions,
			{
				method: 'POST',
				path: `${P}/bill-previews`,
				status: 200,
				// what Go answers: 100 at ₹12.50, 18% within the state, and ₹1,475 printed on the invoice
				body: fakePurchaseBillPreview({
					itc_eligible: true,
					supplier_state: '27',
					company_state: '27',
					lines: [
						fakePurchaseBillLine({
							grn_id: GRN_ID,
							grn_line_no: 1,
							kind: 'product',
							description: 'Paracip 500',
							gst_rate_bps: 1800,
							qty: 100,
							rate_paise: 1250,
							gross_paise: 125_000,
							trade_discount_bps: 0,
							scheme_discount_paise: 0,
							cash_discount_bps: 0,
							taxable_paise: 125_000,
							discount_paise: 0,
							cgst_paise: 11_250,
							sgst_paise: 11_250,
							igst_paise: 0
						})
					],
					taxable_paise: 125_000,
					discount_paise: 0,
					cgst_paise: 11_250,
					sgst_paise: 11_250,
					igst_paise: 0,
					charges: [],
					charges_taxable_paise: 0,
					charges_exempt_paise: 0,
					tcs_paise: 0,
					round_off_paise: 0,
					total_paise: 147_500,
					computed_total_paise: 147_500,
					invoice_total_tolerance_paise: 100,
					invoice_total_within_tolerance: true
				})
			},
			{
				method: 'POST',
				path: `${P}/bills`,
				status: 201,
				body: fakeCreatedNumber({ id: BILL_ID, number: 'PB-0001' })
			},
			{ method: 'GET', path: `${P}/bills`, status: 200, body: page0 },
			{
				method: 'GET',
				path: `${P}/bills/${BILL_ID}`,
				status: 200,
				body: fakePurchaseBill({
					id: BILL_ID,
					number: 'PB-0001',
					supplier_id: SUPPLIER_ID,
					supplier_name: 'Sun Pharma',
					invoice_no: 'INV-77',
					review: 'ok',
					taxable_paise: 125_000,
					cgst_paise: 11_250,
					sgst_paise: 11_250,
					igst_paise: 0,
					paid_paise: 0,
					debited_paise: 0
				})
			}
		]);
		await page.goto(`/purchase/receipts/${GRN_ID}`);
		await footer(page, 'goods-receipt-detail')
			.getByRole('button', { name: 'Enter the bill' })
			.click();
		const sheet = page.getByRole('dialog', { name: 'Enter supplier bill' });
		return sheet;
	}

	test('a bill is entered from a receipt, with its lines and the supplier invoice', async ({
		page
	}) => {
		const sheet = await openBill(page);
		await sheet.getByLabel("Supplier's invoice number").fill('INV-77');
		// the total printed on the invoice (5g review fixes): Go checks the lines against it
		await sheet.getByLabel('Invoice total').fill('1475');
		await sheet.getByLabel('Invoice total').press('Tab');
		// Go's figures for what is on the form now, before anything is saved: on the line and in the totals
		await expect
			.poll(() => lastSentTo(`${P}/bill-previews`))
			.toMatchObject({
				supplier_id: SUPPLIER_ID,
				invoice_total_paise: 147_500,
				lines: [{ grn_id: GRN_ID, grn_line_no: 1, qty: 100, rate_paise: 1250 }]
			});
		await expect(sheet.getByTestId('bill-lines-row')).toContainText('CGST ₹112.50');
		await expect(sheet.getByTestId('bill-preview')).toContainText('₹1,475.00');
		await expect(sheet).not.toContainText('Out of date');
		await sheet.getByRole('button', { name: 'Save bill' }).click();
		// the bill is saved from the receipt it bills: the sheet closes and the receipt stays open
		await expect(sheet).toBeHidden();
		await expect(page).toHaveURL(new RegExp(`/purchase/receipts/${GRN_ID}$`));
		const body = await sentTo(`${P}/bills`);
		expect(body).toMatchObject({
			supplier_id: SUPPLIER_ID,
			invoice_no: 'INV-77',
			invoice_total_paise: 147_500
		});
		expect(body.lines).toEqual([{ grn_id: GRN_ID, grn_line_no: 1, qty: 100, rate_paise: 1250 }]);
	});

	const returnMocks = async () => {
		const note = fakeDebitNote({
			id: NOTE_ID,
			number: 'DN-0001',
			supplier_name: 'Sun Pharma',
			reason: 'expired',
			supplier_credit_ref: ''
		});
		await registerMocks([
			{ method: 'GET', path: `${P}/debit-notes`, status: 200, body: page0 },
			{ method: 'GET', path: `${P}/debit-notes/${NOTE_ID}`, status: 200, body: note },
			{
				method: 'POST',
				path: `${P}/debit-notes`,
				status: 201,
				body: fakeCreatedNumber({ id: NOTE_ID, number: 'DN-0001' })
			},
			supplierOptions,
			{ method: 'GET', path: `${P}/bills`, status: 200, body: page0 },
			{
				method: 'GET',
				path: `${INV}/products`,
				status: 200,
				body: stockPage(stockProduct(PRODUCT))
			},
			{
				method: 'GET',
				path: `${INV}/products/${stockId(PRODUCT)}/batches`,
				status: 200,
				body: listOf(
					stockBatch(BATCH_HELD, PRODUCT, {
						batch_number: 'PCM-2211',
						quantity_quarantined: 40,
						purchase_price_paise: 3100
					}),
					stockBatch(BATCH_FREE, PRODUCT, { batch_number: 'PCM-2300', quantity_quarantined: 0 })
				)
			}
		]);
	};

	test('a return offers only the units held back, and sends the batch with its GST and HSN', async ({
		page
	}) => {
		await returnMocks();
		await page.goto('/purchase/returns');
		await page.getByRole('button', { name: 'Return goods' }).first().click();
		const sheet = page.getByRole('dialog', { name: 'Return goods to supplier' });
		await sheet.locator('select[name="supplier_id"]').selectOption({ label: 'Sun Pharma' });
		await sheet.getByRole('combobox', { name: 'Medicine to return' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Para', { delay: 30 });
		await page.getByRole('option', { name: /Paracip 500/ }).click();
		const batches = sheet.getByLabel('Batch of Paracip 500');
		// the placeholder and the one batch with units held back; the batch with none is not offered
		await expect(batches.locator('option')).toHaveCount(2);
		await expect(batches.locator('option').nth(1)).toContainText('PCM-2211');
		await expect(batches.locator('option').nth(1)).toContainText('40 held back');
		await batches.selectOption({ index: 1 });
		const row = sheet.getByTestId('return-lines-row');
		await expect(row).toContainText('40 held back');
		await row.getByLabel('Quantity returned').fill('10');
		await row.getByLabel('Quantity returned').press('Tab');
		await sheet.getByRole('button', { name: 'Return goods' }).click();
		await expect(page).toHaveURL(new RegExp(`/purchase/returns/${NOTE_ID}$`));
		const body = await sentTo(`${P}/debit-notes`);
		expect(body).toMatchObject({ supplier_id: SUPPLIER_ID, reason: 'expired' });
		// Go stamps the rate, HSN, GST and tax of the line: only what goes back is sent
		expect(body.lines).toEqual([
			{ product_id: stockId(PRODUCT), batch_id: stockId(BATCH_HELD), qty: 10 }
		]);
	});

	test('a medicine with nothing held back says so and points to Stock', async ({ page }) => {
		await returnMocks();
		await registerMocks([
			{
				method: 'GET',
				path: `${INV}/products/${stockId(PRODUCT)}/batches`,
				status: 200,
				body: listOf(stockBatch(BATCH_FREE, PRODUCT, { quantity_quarantined: 0 }))
			}
		]);
		await page.goto('/purchase/returns');
		await page.getByRole('button', { name: 'Return goods' }).first().click();
		const sheet = page.getByRole('dialog', { name: 'Return goods to supplier' });
		await sheet.locator('select[name="supplier_id"]').selectOption({ label: 'Sun Pharma' });
		await sheet.getByRole('combobox', { name: 'Medicine to return' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Para', { delay: 30 });
		await page.getByRole('option', { name: /Paracip 500/ }).click();
		await expect(sheet.getByText(/Only units held back in Stock can be sent back/)).toBeVisible();
		await expect(sheet.getByRole('link', { name: /Hold the units back in Stock/ })).toHaveAttribute(
			'href',
			new RegExp(`/inventory/medicines/${stockId(PRODUCT)}$`)
		);
	});

	/** A bill the supplier has, with the line a short or rate-difference note is about. */
	const billOfSupplier = () =>
		fakePurchaseBill(
			{
				id: BILL_ID,
				number: 'PB-0001',
				invoice_no: 'INV-77',
				supplier_id: SUPPLIER_ID,
				supplier_name: 'Sun Pharma'
			},
			{ seed: 'purchase-writes: the bill of a short note' }
		);

	const billMocks = async () => {
		const bill = billOfSupplier();
		await registerMocks([
			{ method: 'GET', path: `${P}/bills`, status: 200, body: listOf(bill) },
			{ method: 'GET', path: `${P}/bills/${BILL_ID}`, status: 200, body: bill }
		]);
		return bill;
	};

	test('a short-supply note is against a bill and names its line: Go stamps the rest', async ({
		page
	}) => {
		await returnMocks();
		const bill = await billMocks();
		await page.goto('/purchase/returns');
		await page.getByRole('button', { name: 'Return goods' }).first().click();
		const sheet = page.getByRole('dialog', { name: 'Return goods to supplier' });
		await sheet.locator('select[name="supplier_id"]').selectOption({ label: 'Sun Pharma' });
		await sheet.getByLabel('Reason').selectOption('short');
		// no batch picker for a note with no stock; the lines are the bill's
		await expect(sheet.getByRole('combobox', { name: 'Medicine to return' })).toHaveCount(0);
		await sheet.getByLabel('Against bill').selectOption(BILL_ID);
		await sheet.getByLabel('Add a line of the bill').selectOption({ index: 1 });
		await sheet.getByRole('button', { name: 'Add', exact: true }).click();
		const row = sheet.getByTestId('return-lines-row');
		await expect(row).toContainText(bill.lines[0]!.description);
		await row.getByLabel('Quantity short').fill('1');
		await row.getByLabel('Quantity short').press('Tab');
		await sheet.getByRole('button', { name: 'Return goods' }).click();
		await expect(page).toHaveURL(new RegExp(`/purchase/returns/${NOTE_ID}$`));
		const body = await sentTo(`${P}/debit-notes`);
		expect(body).toMatchObject({ bill_id: BILL_ID, reason: 'short' });
		// the bill line and the units: no rate, no GST, no HSN, no description
		expect(body.lines).toEqual([{ bill_line_no: 1, qty: 1 }]);
	});

	test('a company without a GSTIN is told to add it to the company profile, and nothing says it twice (missing_field)', async ({
		page
	}) => {
		await returnMocks();
		await billMocks();
		await registerMocks([
			{
				method: 'POST',
				path: `${P}/debit-notes`,
				status: 422,
				body: {
					error: 'missing_field',
					message: 'raw',
					missing: {
						kind: 'company',
						record_id: '00000000-0000-4000-8000-000000000001',
						record_name: 'Test Pharma',
						field: 'gstin',
						action: 'purchasing'
					}
				}
			}
		]);
		await page.goto('/purchase/returns');
		await page.getByRole('button', { name: 'Return goods' }).first().click();
		const sheet = page.getByRole('dialog', { name: 'Return goods to supplier' });
		await sheet.locator('select[name="supplier_id"]').selectOption({ label: 'Sun Pharma' });
		await sheet.getByLabel('Reason').selectOption('short');
		await sheet.getByLabel('Against bill').selectOption(BILL_ID);
		await sheet.getByLabel('Add a line of the bill').selectOption({ index: 1 });
		await sheet.getByRole('button', { name: 'Add', exact: true }).click();
		await sheet.getByTestId('return-lines-row').getByLabel('Quantity short').fill('1');
		await sheet.getByRole('button', { name: 'Return goods' }).click();
		const note = sheet.getByTestId('missing-field');
		await expect(note).toContainText('Add a GSTIN to the company profile to buy');
		// a company admin may open the profile: the note links it
		await expect(note.getByRole('link', { name: 'Open the company profile' })).toHaveAttribute(
			'href',
			'/settings/tenant/statutory'
		);
		// the note is the refusal's one message: no generic banner beside it
		await expect(sheet.getByRole('alert')).toHaveCount(1);
	});

	test('a rate-difference note sends the difference per unit, and a note with no bill is not sent', async ({
		page
	}) => {
		await returnMocks();
		await billMocks();
		await page.goto('/purchase/returns');
		await page.getByRole('button', { name: 'Return goods' }).first().click();
		const sheet = page.getByRole('dialog', { name: 'Return goods to supplier' });
		await sheet.locator('select[name="supplier_id"]').selectOption({ label: 'Sun Pharma' });
		await sheet.getByLabel('Reason').selectOption('rate_difference');
		// the lines are the bill's: with no bill there is nothing to pick
		await expect(sheet.getByLabel('Add a line of the bill')).toBeDisabled();
		await sheet.getByLabel('Against bill').selectOption(BILL_ID);
		await sheet.getByLabel('Add a line of the bill').selectOption({ index: 1 });
		await sheet.getByRole('button', { name: 'Add', exact: true }).click();
		const row = sheet.getByTestId('return-lines-row');
		await row.getByLabel('Quantity').fill('4');
		await row.getByLabel('Difference per unit').fill('2.5');
		await row.getByLabel('Difference per unit').press('Tab');
		await sheet.getByRole('button', { name: 'Return goods' }).click();
		await expect(page).toHaveURL(new RegExp(`/purchase/returns/${NOTE_ID}$`));
		const body = await sentTo(`${P}/debit-notes`);
		expect(body.lines).toEqual([{ bill_line_no: 1, qty: 4, rate_paise: 250 }]);
	});

	test('a goods receipt Go says is already booked names its GRN, and a batch it refuses says so on the lines', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: `${P}/orders`, status: 200, body: listOf(order()) },
			{ method: 'GET', path: `${P}/orders/${ORDER_ID}`, status: 200, body: order() },
			supplierOptions,
			{
				method: 'POST',
				path: `${P}/goods-receipts`,
				status: 409,
				body: { error: 'duplicate_receipt', existing_number: 'GRN-0007' }
			}
		]);
		await page.goto(`/purchase/orders/${ORDER_ID}`);
		await footer(page, 'purchase-order-detail')
			.getByRole('button', { name: 'Receive goods' })
			.click();
		const sheet = page.getByRole('dialog', { name: 'Book goods in' });
		await sheet.getByLabel("Supplier's challan or invoice no.").fill('CH-118');
		await fillBatchLine(page, sheet);
		await sheet.getByRole('button', { name: 'Book goods in' }).click();
		await expect(sheet.getByRole('alert')).toContainText('already booked as GRN-0007');
		await expect(sheet).toBeVisible();
	});

	// Goods in and returns are sagas (X4E-5): Go answers Pending, and Inventory decides a moment later
	const pendingReceipt = (over: Record<string, unknown> = {}) =>
		fakeGoodsReceipt({
			id: GRN_ID,
			billing: 'unbilled',
			bills: [],
			lines: [],
			purchase_order_id: undefined,
			status: 'pending',
			...over
		});

	test('a posted receipt shows Pending, then Received', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: `${P}/orders`, status: 200, body: listOf(order()) },
			{ method: 'GET', path: `${P}/orders/${ORDER_ID}`, status: 200, body: order() },
			supplierOptions,
			{
				method: 'POST',
				path: `${P}/goods-receipts`,
				status: 201,
				body: { id: GRN_ID, number: 'GRN-0001', status: 'pending' }
			},
			{ method: 'GET', path: `${P}/goods-receipts`, status: 200, body: page0 },
			// pending on the first read, then what Inventory decided
			{
				method: 'GET',
				path: `${P}/goods-receipts/${GRN_ID}`,
				status: 200,
				body: pendingReceipt({ status: 'received' })
			},
			{
				method: 'GET',
				path: `${P}/goods-receipts/${GRN_ID}`,
				status: 200,
				body: pendingReceipt(),
				times: 1
			}
		]);
		await page.goto(`/purchase/orders/${ORDER_ID}`);
		await footer(page, 'purchase-order-detail')
			.getByRole('button', { name: 'Receive goods' })
			.click();
		const sheet = page.getByRole('dialog', { name: 'Book goods in' });
		await sheet.getByLabel("Supplier's challan or invoice no.").fill('CH-118');
		await fillBatchLine(page, sheet);
		await sheet.getByRole('button', { name: 'Book goods in' }).click();
		await expect(page.getByText('Goods in GRN-0001 recorded, taking stock in')).toBeVisible();
		// booked from the order, the new receipt opens: nothing to navigate to by hand
		await expect(page).toHaveURL(new RegExp(`/purchase/receipts/${GRN_ID}$`));
		const status = page.getByTestId('receipt-status');
		await expect(status).toHaveText('Pending');
		await expect(page.getByTestId('receipt-progress')).toBeVisible();
		// no bill until Inventory has said yes
		await expect(page.getByRole('button', { name: 'Enter the bill' })).toHaveCount(0);
		// the open receipt is read again until it settles
		await expect(page.getByTestId('receipt-progress')).toHaveCount(0, { timeout: 15_000 });
		await expect(status).toHaveText('Received');
		await expect(page.getByRole('button', { name: 'Enter the bill' })).toBeVisible();
	});

	test('a failed receipt names the line and the reason', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: `${P}/goods-receipts`, status: 200, body: page0 },
			{
				method: 'GET',
				path: `${P}/goods-receipts/${GRN_ID}`,
				status: 200,
				body: pendingReceipt({
					status: 'failed',
					failure: { code: 'batch_expired', line_no: 2, failed_at: '2026-12-13T09:30:00Z' }
				})
			}
		]);
		await page.goto(`/purchase/receipts/${GRN_ID}`);
		await expect(page.getByTestId('receipt-status')).toHaveText('Failed');
		const tray = page.getByTestId('receipt-failure');
		await expect(tray).toContainText('Line 2');
		await expect(tray).toContainText(/batch has expired/i);
		// a failed receipt is final: nothing to press
		await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Enter the bill' })).toHaveCount(0);
	});

	test('a goods return shows Pending, then Issued', async ({ page }) => {
		await returnMocks();
		await registerMocks([
			{
				method: 'POST',
				path: `${P}/debit-notes`,
				status: 201,
				body: { id: NOTE_ID, number: 'DN-0001', status: 'pending' }
			},
			{
				method: 'GET',
				path: `${P}/debit-notes/${NOTE_ID}`,
				status: 200,
				body: fakeDebitNote({ id: NOTE_ID, status: 'pending' }),
				times: 1
			}
		]);
		await page.goto('/purchase/returns');
		await page.getByRole('button', { name: 'Return goods' }).first().click();
		const sheet = page.getByRole('dialog', { name: 'Return goods to supplier' });
		await sheet.locator('select[name="supplier_id"]').selectOption({ label: 'Sun Pharma' });
		await sheet.getByRole('combobox', { name: 'Medicine to return' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Para', { delay: 30 });
		await page.getByRole('option', { name: /Paracip 500/ }).click();
		await sheet.getByLabel('Batch of Paracip 500').selectOption({ index: 1 });
		const row = sheet.getByTestId('return-lines-row');
		await row.getByLabel('Quantity returned').fill('10');
		await row.getByLabel('Quantity returned').press('Tab');
		await sheet.getByRole('button', { name: 'Return goods' }).click();
		await expect(page.getByText('Return DN-0001 recorded, taking stock out')).toBeVisible();
		await expect(page).toHaveURL(new RegExp(`/purchase/returns/${NOTE_ID}$`));
		const status = page.getByTestId('debit-note-status');
		await expect(status).toHaveText('Pending');
		await expect(page.getByTestId('debit-note-progress')).toBeVisible();
		await expect(page.getByTestId('debit-note-progress')).toHaveCount(0, { timeout: 15_000 });
		await expect(status).toHaveText('Issued');
	});

	test('a stalled receipt offers Try again', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: `${P}/goods-receipts`, status: 200, body: page0 },
			{
				method: 'GET',
				path: `${P}/goods-receipts/${GRN_ID}`,
				status: 200,
				body: pendingReceipt({ stalled: true })
			},
			{
				method: 'POST',
				path: `${P}/goods-receipts/${GRN_ID}/retry`,
				status: 200,
				body: pendingReceipt({ stalled: false })
			}
		]);
		await page.goto(`/purchase/receipts/${GRN_ID}`);
		await expect(page.getByTestId('receipt-progress')).toContainText(/Still working/);
		await footer(page, 'goods-receipt-detail').getByRole('button', { name: 'Try again' }).click();
		await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
		await expect(page.getByTestId('receipt-progress')).not.toContainText(/Still working/);
		expect(
			(await listMockCalls()).some(
				(c) => c.method === 'POST' && c.path === `${P}/goods-receipts/${GRN_ID}/retry`
			)
		).toBe(true);
	});

	test('material goes to a job worker who is a manufacturer', async ({ page }) => {
		const challan = fakeChallan({
			id: CHALLAN_ID,
			number: 'JW-0001',
			job_worker_name: 'Zenith Remedies',
			state: 'open',
			lines: [],
			receipts: []
		});
		await registerMocks([
			supplierOptions,
			{
				method: 'GET',
				path: `${P}/materials/options`,
				status: 200,
				body: {
					items: [
						fakePurchaseMaterial({
							id: MATERIAL_ID,
							name: 'Carton 10x10',
							unit: 'pcs',
							gst_rate_bps: 1800,
							quantity_on_hand: 500,
							is_active: true
						})
					]
				}
			},
			{ method: 'GET', path: `${P}/job-work-challans`, status: 200, body: page0 },
			{ method: 'GET', path: `${P}/job-work-balances`, status: 200, body: { items: [] } },
			{
				method: 'POST',
				path: `${P}/job-work-challans`,
				status: 201,
				body: fakeCreatedNumber({ id: CHALLAN_ID, number: 'JW-0001' })
			},
			{ method: 'GET', path: `${P}/job-work-challans/${CHALLAN_ID}`, status: 200, body: challan }
		]);
		await page.goto('/purchase/job-work');
		await page.getByRole('button', { name: 'Send to job worker' }).first().click();
		const sheet = page.getByRole('dialog', { name: 'Send to job worker' });
		// the contract manufacturer is offered as the job worker
		await sheet.locator('select[name="supplier_id"]').selectOption({ label: 'Zenith Remedies' });
		await sheet.getByRole('combobox', { name: 'Add an item' }).click();
		await page.getByRole('option', { name: /Carton 10x10/ }).click();
		const row = sheet.getByTestId('challan-lines-row');
		await row.getByLabel('Quantity sent').fill('100');
		await row.getByLabel('Quantity sent').press('Tab');
		await row.getByLabel('Value of the goods').fill('5000');
		await row.getByLabel('Value of the goods').press('Tab');
		await sheet.getByRole('button', { name: 'Send material' }).click();
		await expect(page).toHaveURL(new RegExp(`/purchase/job-work/${CHALLAN_ID}$`));
		const body = await sentTo(`${P}/job-work-challans`);
		expect(body.job_worker_id).toBe(MAKER_ID);
		expect(body.lines).toEqual([{ material_id: MATERIAL_ID, qty_sent: 100, value_paise: 500_000 }]);
	});

	test('an order is raised through its form, the product found with the one product picker', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: `${P}/orders`, status: 200, body: page0 },
			{
				method: 'GET',
				path: `${P}/orders/${ORDER_ID}`,
				status: 200,
				body: order({ state: 'draft' })
			},
			supplierOptions,
			{
				method: 'POST',
				path: `${P}/orders`,
				status: 201,
				body: fakeCreatedNumber({ id: ORDER_ID, number: 'PO-0001' })
			},
			{
				method: 'GET',
				path: `${INV}/products`,
				status: 200,
				body: stockPage(stockProduct(PRODUCT))
			}
		]);
		await page.goto('/purchase/orders');
		await page.getByRole('button', { name: 'New order' }).first().click();
		const sheet = page.getByRole('dialog', { name: 'New purchase order' });
		await sheet.locator('select[name="supplier_id"]').selectOption({ label: 'Sun Pharma' });
		await sheet.getByRole('combobox', { name: 'Add an item' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Para', { delay: 30 });
		await page.getByRole('option', { name: /Paracip 500/ }).click();
		const row = sheet.getByTestId('order-lines-row');
		await row.getByLabel(/^Quantity/).fill('100');
		await row.getByLabel(/^Quantity/).press('Tab');
		await row.getByLabel('Rate per unit').fill('12.5');
		await row.getByLabel('Rate per unit').press('Tab');
		await sheet.getByRole('button', { name: 'Save as draft' }).click();
		await expect(page).toHaveURL(new RegExp(`/purchase/orders/${ORDER_ID}$`));
		const body = await sentTo(`${P}/orders`);
		expect(body.supplier_id).toBe(SUPPLIER_ID);
		expect(body.lines[0]).toMatchObject({
			kind: 'product',
			item_id: stockId(PRODUCT),
			ordered_qty: 100,
			rate_paise: 1250
		});
	});

	test('a placed purchase order prints and downloads the PDF Go archived', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: `${P}/orders`, status: 200, body: listOf(order()) },
			{ method: 'GET', path: `${P}/orders/${ORDER_ID}`, status: 200, body: order() }
		]);
		await page.goto(`/purchase/orders/${ORDER_ID}`);
		const detail = page.getByTestId('purchase-order-detail');
		await expect(detail.getByText('Order value with GST')).toBeVisible();
		await expect(detail.getByText('Taxable value')).toBeVisible();
		const actions = footer(page, 'purchase-order-detail');
		await expect(actions.getByRole('link', { name: 'Print' })).toHaveAttribute(
			'href',
			new RegExp(`/open/documents/purchase-order/${ORDER_ID}\\?variant=print`)
		);
		await expect(actions.getByRole('link', { name: 'Download' })).toHaveAttribute(
			'href',
			/variant=share&disposition=attachment/
		);
	});

	test('a cancelled order has nothing to print', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/orders`,
				status: 200,
				body: listOf(order({ state: 'cancelled' }))
			},
			{
				method: 'GET',
				path: `${P}/orders/${ORDER_ID}`,
				status: 200,
				body: order({ state: 'cancelled', reason: 'Ordered twice' })
			}
		]);
		await page.goto(`/purchase/orders/${ORDER_ID}`);
		await expect(page.getByTestId('purchase-order-detail')).toBeVisible();
		await expect(page.getByTestId('document-actions')).toHaveCount(0);
	});
});

test.describe('Purchase lists: filters', () => {
	test.beforeEach(async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMS });
		// a document's detail reads what was set against it: nothing unless a test serves some
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/credit-applications`,
				status: 200,
				body: { items: [], has_more: false }
			}
		]);
	});

	test('payables are filtered by how late and by supplier, in the URL, and the records keep the filters', async ({
		page
	}) => {
		const late = fakePayable({
			id: U(0x31),
			number: 'PB-0009',
			supplier_id: SUPPLIER_ID,
			supplier_name: 'Sun Pharma',
			invoice_no: 'INV-9',
			due_on: '2026-11-20',
			outstanding_paise: 100_000,
			days_past_due: 9,
			review: 'ok'
		});
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/payables`,
				status: 200,
				body: listOf(late, fakePayable({ ...late, id: U(0x32), number: 'PB-0010' }))
			},
			{
				method: 'GET',
				path: `${P}/payables`,
				query: { bucket: '1_15' },
				status: 200,
				body: listOf(late)
			},
			{
				method: 'GET',
				path: `${P}/payables`,
				query: { bucket: '1_15', supplier_id: SUPPLIER_ID },
				status: 200,
				body: listOf(late)
			},
			{
				method: 'GET',
				path: `${P}/payables/ageing-buckets`,
				status: 200,
				body: {
					not_due: { count: 3, amount_paise: 300_000 },
					due_soon: { count: 1, amount_paise: 100_000 },
					days_1_15: { count: 1, amount_paise: 100_000 },
					days_16_30: { count: 0, amount_paise: 0 },
					days_31_60: { count: 0, amount_paise: 0 },
					over_60: { count: 0, amount_paise: 0 }
				}
			},
			supplierOptions
		]);
		await page.goto('/purchase/payables');
		// the tiles do not overlap: 3 not due, 1 of them due within the week, so 2 are due later
		await expect(page.getByTestId('payables-overview').getByText('Due later')).toBeVisible();
		await expect(page.getByTestId('payables-overview').getByText('2 bills')).toBeVisible();
		const list = page.getByTestId('purchase-list');
		await list.getByRole('button', { name: 'Filters' }).click();
		await list.getByLabel('How late').selectOption('1_15');
		await expect(page).toHaveURL(/[?&]bucket=1_15/);
		await list.getByLabel('Supplier').selectOption({ label: 'Sun Pharma' });
		await expect(page).toHaveURL(new RegExp(`supplier_id=${SUPPLIER_ID}`));
		await expect(list.getByText('PB-0009 · Sun Pharma')).toHaveCount(1);
		const asked = (await listMockCalls()).filter((c) => c.path === `${P}/payables`);
		expect(asked.at(-1)?.query).toContain('bucket=1_15');
		expect(asked.at(-1)?.query).toContain(`supplier_id=${SUPPLIER_ID}`);
	});

	test('orders are filtered to those awaiting goods', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/orders`,
				status: 200,
				body: listOf(order(), order({ number: 'PO-0002', id: U(0xa5), state: 'draft' }))
			},
			{
				method: 'GET',
				path: `${P}/orders`,
				query: { view: 'awaiting' },
				status: 200,
				body: listOf(order())
			},
			supplierOptions
		]);
		await page.goto('/purchase/orders');
		const list = page.getByTestId('purchase-list');
		await expect(list.getByText(/PO-0002/)).toBeVisible();
		await list.getByRole('button', { name: 'Filters' }).click();
		await list.getByLabel('Show').selectOption('awaiting');
		await expect(list.getByText(/PO-0002/)).toHaveCount(0);
		await expect(list.getByText(/PO-0001/)).toBeVisible();
	});

	test('?new=1 opens the order sheet once and leaves the address', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: `${P}/orders`, status: 200, body: page0 },
			supplierOptions
		]);
		await page.goto('/purchase/orders?new=1');
		const sheet = page.getByRole('dialog', { name: /order/i });
		await expect(sheet).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(sheet).toBeHidden();
		await expect(page).not.toHaveURL(/new=1/);
	});

	test('the search box asks Go (q) and never writes the text in the address', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/orders`,
				status: 200,
				body: listOf(order({ number: 'PO-0002' }))
			},
			{
				method: 'GET',
				path: `${P}/orders`,
				query: { q: 'PO-0001' },
				status: 200,
				body: listOf(order())
			},
			supplierOptions
		]);
		await page.goto('/purchase/orders');
		const list = page.getByTestId('purchase-list');
		await expect(list.getByText(/PO-0002/)).toBeVisible();
		await list
			.getByRole('searchbox', { name: /Search by order number or supplier/ })
			.fill('PO-0001');
		await expect(list.getByText(/PO-0001/)).toBeVisible();
		await expect(list.getByText(/PO-0002/)).toHaveCount(0);
		// a name or a number someone searches for is not an address (rule 10): the page's state, not the URL's
		expect(page.url()).not.toContain('PO-0001');
		expect(page.url()).not.toContain('q=');
		// the lists Go does not search have no box
		await registerMocks([{ method: 'GET', path: `${P}/materials`, status: 200, body: page0 }]);
		await page.goto('/purchase/materials');
		await expect(page.getByRole('searchbox')).toHaveCount(0);
	});
});

test.describe('Reorder suggestions and money on account', () => {
	const PAYMENT_ID = U(0xb4);
	const suggestion = {
		kind: 'product',
		item_id: stockId(PRODUCT),
		name: 'Paracip 500',
		on_hand: 40,
		reorder_level: 100,
		on_order: 20,
		suggested_qty: 40,
		last_supplier_id: SUPPLIER_ID,
		last_supplier_name: 'Sun Pharma',
		last_rate_paise: 1250,
		last_received_on: '2026-11-02'
	};

	test.beforeEach(async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMS });
		// a document's detail reads what was set against it: nothing unless a test serves some
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/credit-applications`,
				status: 200,
				body: { items: [], has_more: false }
			}
		]);
	});

	test('a suggestion starts an order to its last supplier at its last rate', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/reorder-suggestions`,
				status: 200,
				body: { items: [suggestion] }
			},
			supplierOptions,
			{
				method: 'POST',
				path: `${P}/orders`,
				status: 201,
				body: fakeCreatedNumber({ id: ORDER_ID, number: 'PO-0001' })
			},
			{ method: 'GET', path: `${P}/orders`, status: 200, body: page0 },
			{ method: 'GET', path: `${P}/orders/${ORDER_ID}`, status: 200, body: order() }
		]);
		await page.goto('/purchase/reorder');
		const list = page.getByTestId('purchase-list');
		await expect(list.getByText('Paracip 500')).toBeVisible();
		await expect(list.getByText('Buy 40')).toBeVisible();
		// no search and no filters on a list Go does not page
		await expect(page.getByRole('searchbox')).toHaveCount(0);
		await list.getByText('Paracip 500').click();
		const detail = page.getByTestId('reorder-detail');
		await expect(detail).toContainText('Sun Pharma');
		await footer(page, 'reorder-detail').getByRole('button', { name: 'Make an order' }).click();
		const sheet = page.getByRole('dialog', { name: 'New purchase order' });
		await expect(sheet.locator('select[name="supplier_id"]')).toHaveValue(SUPPLIER_ID);
		const row = sheet.getByTestId('order-lines-row');
		await expect(row.getByRole('spinbutton', { name: 'Quantity', exact: true })).toHaveValue('40');
		await expect(row.getByLabel('Rate per unit')).toHaveValue('12.5');
		await sheet.getByRole('button', { name: 'Save as draft' }).click();
		await expect(page).toHaveURL(new RegExp(`/purchase/orders/${ORDER_ID}$`));
		const body = await sentTo(`${P}/orders`);
		expect(body.supplier_id).toBe(SUPPLIER_ID);
		expect(body.lines).toEqual([
			{ kind: 'product', item_id: stockId(PRODUCT), ordered_qty: 40, free_qty: 0, rate_paise: 1250 }
		]);
	});

	test('a payment holding money on account offers Apply credit, not a way to use it on a new payment', async ({
		page
	}) => {
		const settled = fakePurchasePayment(
			{ id: PAYMENT_ID, supplier_id: SUPPLIER_ID, on_account_paise: 50_000, cancelled_at: null },
			{ seed: 'purchase-writes: a payment on account' }
		);
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/payments`,
				status: 200,
				body: { ...page0, sort: 'date:desc' }
			},
			{ method: 'GET', path: `${P}/payments/${PAYMENT_ID}`, status: 200, body: settled },
			{
				method: 'GET',
				path: `${P}/credit-applications`,
				status: 200,
				body: { items: [], has_more: false }
			}
		]);
		await page.goto(`/purchase/payments/${PAYMENT_ID}`);
		await expect(page.getByTestId('supplier-payment-detail')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Use money on account' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Apply credit' })).toBeVisible();
	});
});

test.describe('Purchase summaries: fit and the sheets under axe', () => {
	test.beforeEach(async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMS });
		// a document's detail reads what was set against it: nothing unless a test serves some
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/credit-applications`,
				status: 200,
				body: { items: [], has_more: false }
			}
		]);
	});

	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}, Payables and Job work: ${screen.promise}`, async ({ page }) => {
			const rows = Array.from({ length: 30 }, (_, i) =>
				fakePayable({
					id: U(0x400 + i),
					number: `PB-${1000 + i}`,
					supplier_name: 'Sun Pharma',
					invoice_no: `INV-${i}`,
					outstanding_paise: 10_000
				})
			);
			await registerMocks([
				{ method: 'GET', path: `${P}/payables`, status: 200, body: listOf(...rows) },
				{
					method: 'GET',
					path: `${P}/payables/ageing-buckets`,
					status: 200,
					body: {
						not_due: { count: 3, amount_paise: 300_000 },
						due_soon: { count: 1, amount_paise: 100_000 },
						days_1_15: { count: 1, amount_paise: 100_000 },
						days_16_30: { count: 1, amount_paise: 100_000 },
						days_31_60: { count: 1, amount_paise: 100_000 },
						over_60: { count: 1, amount_paise: 100_000 }
					}
				},
				{ method: 'GET', path: `${P}/job-work-challans`, status: 200, body: page0 },
				{
					method: 'GET',
					path: `${P}/job-work-balances`,
					status: 200,
					body: {
						items: Array.from({ length: 8 }, (_, i) => ({
							job_worker_id: SUPPLIER_ID,
							job_worker_name: 'Print Works',
							material_id: U(0x500 + i),
							description: `Carton ${i}`,
							uqc: 'PCS',
							qty_sent: 100,
							qty_returned: 40,
							qty_consumed: 10,
							balance: 50,
							oldest_challan_date: '2026-10-01'
						}))
					}
				}
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await page.goto('/purchase/payables');
			await screen.expectScreen(page, page.getByTestId('payables-overview'));
			await page.goto('/purchase/job-work');
			await screen.expectScreen(page, page.getByTestId('job-work-overview'));
		});
	}

	const sheets: Array<[string, string, RegExp]> = [
		['/purchase/orders', 'New order', /order/i],
		['/purchase/receipts', 'Book goods in', /Book goods in/],
		['/purchase/returns', 'Return goods', /Return goods/],
		['/purchase/job-work', 'Send to job worker', /Send to job worker/],
		['/purchase/payables', 'Pay supplier', /Pay supplier/]
	];
	// one test a sheet: the five pages opened and scanned in one test outgrew its 30 s in WebKit on Linux (2026-12-03)
	for (const [path, button, name] of sheets)
		test(`${path}: the sheet has no critical or serious accessibility violations`, async ({
			page
		}) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await registerMocks([
				supplierOptions,
				{ method: 'GET', path: `${P}/materials/options`, status: 200, body: { items: [] } },
				{ method: 'GET', path: `${P}/orders`, status: 200, body: page0 },
				{ method: 'GET', path: `${P}/goods-receipts`, status: 200, body: page0 },
				{ method: 'GET', path: `${P}/debit-notes`, status: 200, body: page0 },
				{ method: 'GET', path: `${P}/job-work-challans`, status: 200, body: page0 },
				{ method: 'GET', path: `${P}/job-work-balances`, status: 200, body: { items: [] } },
				{ method: 'GET', path: `${P}/payables`, status: 200, body: page0 },
				{
					method: 'GET',
					path: `${P}/payables/ageing-buckets`,
					status: 200,
					body: {
						not_due: { count: 0, amount_paise: 0 },
						due_soon: { count: 0, amount_paise: 0 },
						days_1_15: { count: 0, amount_paise: 0 },
						days_16_30: { count: 0, amount_paise: 0 },
						days_31_60: { count: 0, amount_paise: 0 },
						over_60: { count: 0, amount_paise: 0 }
					}
				}
			]);
			await page.goto(path);
			await page.getByRole('button', { name: button }).first().click();
			const sheet = page.getByRole('dialog', { name });
			await expect(sheet).toBeVisible();
			await settleForScan(page);
			const results = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
				.include('[role="dialog"]')
				.analyze();
			const blocking = results.violations.filter(
				(v) => v.impact === 'critical' || v.impact === 'serious'
			);
			expect(blocking, `${path}: ${JSON.stringify(blocking, null, 2)}`).toEqual([]);
			await page.keyboard.press('Escape');
			await expect(sheet).toBeHidden();
		});
});
