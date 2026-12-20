import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { settleForScan } from './helpers/settle';
import { SCREEN_SAMPLES } from './helpers/screens';
import {
	fakeChallan,
	fakeDebitNote,
	fakePayable,
	fakePurchaseBill,
	fakePurchaseMaterial,
	fakePurchaseOrder,
	fakePurchasePayment,
	fakePurchaseSupplier,
	fakeSupplierCredits,
	type Overrides
} from '../support/fake/playwright';
import type { PurchaseOrder } from '../../src/lib/api/generated/openapi-zod';

/**
 * Purchase (/purchase/{section}/{id?}): the supplier side, one app on AppFrame like Orders and Dispatch. Go
 * `/v1/purchase/...`.
 *
 *   Sections: each only for a caller who may read it; a typed link to another is the guard's redirect home.
 *   Orders:   a draft is placed with no approval step; cancelling asks why.
 *   Bills:    a bill held for a rate difference says so and is released by accepting it; paying waits until then.
 *   Suppliers: a GSTIN fills the state code; the create answers the supplier, opened beside the list.
 *   Payments: the amount is put against bills (oldest first); Go's cash warning is said, the payment is recorded.
 *   Fit:      no scroll of the screen from 1280 x 768 up; below, every control reachable.
 */

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ORDER_ID = U(0xa1);
const BILL_ID = U(0xb1);
const SUPPLIER_ID = U(0xc1);
const PAYMENT_ID = U(0xd1);
const P = '/api/v1/purchase';

const MANAGER = [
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
	'purchase.jobwork.read'
];

const order = (over: Overrides<typeof PurchaseOrder> = {}) =>
	fakePurchaseOrder({
		id: ORDER_ID,
		number: 'PO-0001',
		supplier_id: SUPPLIER_ID,
		supplier_name: 'Sun Pharma',
		state: 'draft',
		expected_on: '2026-12-10',
		receipts: [],
		lines: [
			{
				line_no: 1,
				kind: 'product',
				item_id: U(0xe1),
				description: 'Paracetamol 500 mg',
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

const bill = (over: Record<string, unknown> = {}) =>
	fakePurchaseBill({
		id: BILL_ID,
		number: 'PB-0001',
		supplier_id: SUPPLIER_ID,
		supplier_name: 'Sun Pharma',
		invoice_no: 'INV-9',
		review: 'ok',
		bill_date: '2026-11-20',
		due_on: '2026-12-20',
		taxable_paise: 125_000,
		cgst_paise: 11_250,
		sgst_paise: 11_250,
		igst_paise: 0,
		paid_paise: 0,
		debited_paise: 0,
		lines: [
			{
				grn_id: U(0xf1),
				grn_line_no: 1,
				kind: 'product',
				item_id: U(0xe1),
				description: 'Paracetamol 500 mg',
				gst_rate_bps: 1800,
				qty: 100,
				rate_paise: 1250,
				gross_paise: 125_000,
				trade_discount_bps: 0,
				scheme_discount_paise: 0,
				cash_discount_bps: 0,
				discount_paise: 0,
				taxable_paise: 125_000,
				cgst_paise: 11_250,
				sgst_paise: 11_250,
				igst_paise: 0
			}
		],
		...over
	});

// a document's detail reads what was set against it: nothing unless a test serves some
const serveNoApplications = () =>
	registerMocks([
		{
			method: 'GET',
			path: `${P}/credit-applications`,
			status: 200,
			body: { items: [], has_more: false }
		}
	]);

async function serveOrder(open = order(), items: unknown[] = [open]) {
	await registerMocks([
		{ method: 'GET', path: `${P}/orders`, status: 200, body: { items, has_more: false } },
		{ method: 'GET', path: `${P}/orders/${ORDER_ID}`, status: 200, body: open }
	]);
}
async function serveBill(open = bill(), items: unknown[] = [open]) {
	await registerMocks([
		{ method: 'GET', path: `${P}/bills`, status: 200, body: { items, has_more: false } },
		{ method: 'GET', path: `${P}/bills/${BILL_ID}`, status: 200, body: open }
	]);
}

const footer = (page: Page, testId: string) =>
	page.getByTestId(testId).locator('[data-slot="action-footer"]');

test.describe('Purchase', () => {
	test('/purchase opens the first section the caller may read, and the nav lists only theirs', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: ['purchase.bills.read'] });
		await serveBill();
		await page.goto('/purchase');
		await expect(page).toHaveURL(/\/purchase\/bills$/);
		const nav = page.getByRole('navigation', { name: 'Purchase sections' });
		await expect(nav.getByRole('link', { name: 'Bills' })).toBeVisible();
		await expect(nav.getByRole('link', { name: 'Returns' })).toBeVisible();
		await expect(nav.getByRole('link', { name: 'Orders' })).toHaveCount(0);
		await expect(nav.getByRole('link', { name: 'Suppliers' })).toHaveCount(0);
		await expect(page.getByTestId('purchase-list').getByText('PB-0001 · Sun Pharma')).toBeVisible();
	});

	test('a typed link to a section the caller may not read goes home, and no Go call is made', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: ['purchase.bills.read'] });
		await serveOrder();
		await page.goto('/purchase/orders');
		await expect(page).toHaveURL(/\/home$/);
		expect((await listMockCalls()).some((c) => c.path === `${P}/orders`)).toBe(false);
	});

	test('a draft order is placed in one step, with no approval', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		await serveOrder();
		await registerMocks([
			{
				method: 'POST',
				path: `${P}/orders/${ORDER_ID}/placements`,
				status: 200,
				body: order({ state: 'placed' })
			}
		]);
		await page.goto(`/purchase/orders/${ORDER_ID}`);
		const detail = page.getByTestId('purchase-order-detail');
		await expect(detail.getByText('Paracetamol 500 mg')).toBeVisible();
		await expect(detail.getByText('Draft')).toBeVisible();
		await expect(page.getByRole('button', { name: /approv/i })).toHaveCount(0);
		await footer(page, 'purchase-order-detail')
			.getByRole('button', { name: 'Place order' })
			.click();
		await expect(detail.getByText('Placed')).toBeVisible();
		await expect(
			footer(page, 'purchase-order-detail').getByRole('button', { name: 'Receive goods' })
		).toBeVisible();
		await expect(page.getByRole('button', { name: 'Place order' })).toHaveCount(0);
	});

	test('cancelling an order asks why and sends the reason', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		await serveOrder(order({ state: 'placed' }));
		await registerMocks([
			{
				method: 'POST',
				path: `${P}/orders/${ORDER_ID}/cancel`,
				status: 200,
				body: order({ state: 'cancelled', reason: 'Ordered twice' })
			}
		]);
		await page.goto(`/purchase/orders/${ORDER_ID}`);
		await footer(page, 'purchase-order-detail')
			.getByRole('button', { name: 'Cancel order' })
			.click();
		await page.getByLabel(/Reason/).fill('Ordered twice');
		await page.getByRole('button', { name: 'Cancel order' }).last().click();
		await expect(page.getByTestId('purchase-order-detail').getByText('Cancelled')).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/cancel') && c.body);
		expect(JSON.parse(sent?.body ?? '{}')).toEqual({ reason: 'Ordered twice' });
	});

	test('without the manage permission the order steps are not offered', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: ['purchase.orders.read'] });
		await serveOrder();
		await page.goto(`/purchase/orders/${ORDER_ID}`);
		await expect(page.getByTestId('purchase-order-detail')).toBeVisible();
		await expect(page.getByRole('button', { name: /^(Place|Cancel|Change|Receive)/ })).toHaveCount(
			0
		);
		await expect(page.getByRole('button', { name: 'New order' })).toHaveCount(0);
	});

	test('a bill held for a rate difference says so, cannot be paid, and is released by accepting it', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		await serveBill(bill({ review: 'needs_review' }));
		await registerMocks([
			{
				method: 'POST',
				path: `${P}/bills/${BILL_ID}/variance-acceptances`,
				status: 200,
				body: bill({ review: 'ok' })
			}
		]);
		await page.goto(`/purchase/bills/${BILL_ID}`);
		const detail = page.getByTestId('purchase-bill-detail');
		await expect(detail.getByTestId('bill-variance')).toContainText(
			'differs from the purchase order'
		);
		await expect(page.getByRole('button', { name: 'Pay this bill' })).toHaveCount(0);
		await page.getByRole('button', { name: 'Accept the difference' }).click();
		await expect(detail.getByTestId('bill-variance')).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Pay this bill' })).toBeVisible();
	});

	// 5g review fixes: releasing a held bill is the checker's step, its own permission (purchase.bills.accept_variance)
	test('entering bills is not releasing them: a held bill offers Accept only to a member who may accept a variance', async ({
		page
	}) => {
		await serveBill(bill({ review: 'needs_review' }));
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['purchase.bills.read', 'purchase.bills.manage']
		});
		await page.goto(`/purchase/bills/${BILL_ID}`);
		await expect(page.getByTestId('bill-variance')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Accept the difference' })).toHaveCount(0);

		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['purchase.bills.read', 'purchase.bills.accept_variance']
		});
		await page.goto(`/purchase/bills/${BILL_ID}`);
		await expect(page.getByRole('button', { name: 'Accept the difference' })).toBeVisible();
	});

	test('a bill shows its GST by head, what is paid and what is still owing', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		await serveBill(bill({ paid_paise: 40_000 }));
		await page.goto(`/purchase/bills/${BILL_ID}`);
		const detail = page.getByTestId('purchase-bill-detail');
		await expect(detail.getByText('CGST', { exact: true })).toBeVisible();
		await expect(detail.getByText('SGST', { exact: true })).toBeVisible();
		await expect(detail.getByText('IGST', { exact: true })).toHaveCount(0);
		await expect(detail.getByText('₹1,475.00')).toBeVisible();
		await expect(detail.getByText('₹1,075.00').first()).toBeVisible(); // 1,475.00 less 400.00 paid
	});

	test('a GSTIN fills the state code; saving a supplier opens it beside the list', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		const made = fakePurchaseSupplier({
			id: SUPPLIER_ID,
			name: 'Sun Pharma',
			kind: 'manufacturer',
			state_code: '27',
			is_active: true,
			outstanding_paise: 0,
			on_account_paise: 0
		});
		await registerMocks([
			{ method: 'GET', path: `${P}/suppliers`, status: 200, body: { items: [], has_more: false } },
			{ method: 'POST', path: `${P}/suppliers`, status: 201, body: { id: SUPPLIER_ID } },
			{ method: 'GET', path: `${P}/suppliers/${SUPPLIER_ID}`, status: 200, body: made },
			{
				method: 'GET',
				path: `${P}/suppliers/${SUPPLIER_ID}/ledger-entries`,
				status: 200,
				body: { items: [], has_more: false }
			},
			// a new supplier has no credit and nothing owing
			{
				method: 'GET',
				path: `${P}/suppliers/${SUPPLIER_ID}/credits`,
				status: 200,
				body: fakeSupplierCredits({ credit_to_apply_paise: 0, credits: [] })
			},
			{ method: 'GET', path: `${P}/payables`, status: 200, body: { items: [], has_more: false } }
		]);
		await page.goto('/purchase/suppliers');
		await page.getByRole('button', { name: 'New supplier' }).first().click();
		await page.getByRole('textbox', { name: /^Name/ }).fill('Sun Pharma');
		await page.getByLabel('GSTIN').fill('27aaapl1234c1z5');
		await expect(page.getByRole('combobox', { name: 'State', exact: true })).toHaveValue('27');
		await page.getByRole('button', { name: 'Add supplier' }).click();
		await expect(page).toHaveURL(new RegExp(`/purchase/suppliers/${SUPPLIER_ID}$`));
		await expect(page.getByTestId('supplier-detail')).toBeVisible();
		const sent = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path === `${P}/suppliers`
		);
		expect(JSON.parse(sent?.body ?? '{}')).toMatchObject({
			name: 'Sun Pharma',
			state_code: '27',
			gstin: '27AAAPL1234C1Z5',
			kind: 'manufacturer'
		});
	});

	test('"Pay this bill" puts the payment against that bill, even when the bills owing arrive after the sheet opens (FWR-C1)', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		const open = bill();
		await serveBill(open);
		const owing = fakePayable({
			kind: 'bill',
			id: BILL_ID,
			number: 'PB-0001',
			supplier_id: SUPPLIER_ID,
			supplier_name: 'Sun Pharma',
			invoice_no: 'INV-9',
			outstanding_paise: open.outstanding_paise,
			review: 'ok'
		});
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/payables`,
				status: 200,
				body: { items: [owing], has_more: false }
			},
			{
				method: 'GET',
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
						}
					]
				}
			},
			{ method: 'POST', path: `${P}/payments`, status: 201, body: { id: PAYMENT_ID } }
		]);
		// the bill's detail never reads the supplier's bills owing: the sheet's read starts cold and lands late
		let release!: () => void;
		const held = new Promise<void>((r) => (release = r));
		await page.route('**/api/v1/purchase/payables?*', async (route) => {
			await held;
			await route.continue();
		});
		await page.goto(`/purchase/bills/${BILL_ID}`);
		await page.getByRole('button', { name: 'Pay this bill' }).click();
		const sheet = page.getByRole('dialog', { name: /Pay/ });
		await expect(sheet.locator('[role="status"]').first()).toBeVisible();
		release();
		const row = sheet.getByTestId('payment-allocations-row');
		await expect(row.getByLabel('Pay against this bill')).toHaveValue(
			String(open.outstanding_paise / 100)
		);
		await sheet.getByRole('button', { name: 'Record payment' }).click();
		await expect
			.poll(async () =>
				(await listMockCalls()).some((c) => c.method === 'POST' && c.path === `${P}/payments`)
			)
			.toBe(true);
		const sent = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path === `${P}/payments`
		);
		expect(JSON.parse(sent?.body ?? '{}').applications).toEqual([
			{ target_kind: 'bill', target_id: BILL_ID, amount_paise: open.outstanding_paise }
		]);
	});

	test('a payment is put against the oldest bill first; the cash warning is said and the payment is kept', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		const owing = [
			fakePayable({
				kind: 'bill',
				id: U(0x11),
				number: 'PB-0002',
				supplier_id: SUPPLIER_ID,
				supplier_name: 'Sun Pharma',
				invoice_no: 'INV-2',
				due_on: '2026-12-30',
				outstanding_paise: 300_000,
				days_past_due: 0,
				review: 'ok'
			}),
			fakePayable({
				kind: 'opening_bill',
				id: U(0x12),
				number: 'PB-0001',
				supplier_id: SUPPLIER_ID,
				supplier_name: 'Sun Pharma',
				invoice_no: 'INV-1',
				due_on: '2026-11-01',
				outstanding_paise: 200_000,
				days_past_due: 29,
				review: 'ok'
			})
		];
		const paid = fakePurchasePayment({
			id: PAYMENT_ID,
			number: 'SP-0001',
			supplier_id: SUPPLIER_ID,
			supplier_name: 'Sun Pharma',
			amount_paise: 250_000,
			method: 'cash',
			on_account_paise: 0
		});
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/payables`,
				status: 200,
				body: { items: owing, has_more: false }
			},
			{ method: 'GET', path: `${P}/payables/ageing-buckets`, status: 200, body: ageing() },
			{
				method: 'GET',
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
						}
					]
				}
			},
			{
				method: 'GET',
				path: `${P}/payments`,
				status: 200,
				body: { items: [paid], has_more: false, sort: 'date:desc' }
			},
			{ method: 'GET', path: `${P}/payments/${PAYMENT_ID}`, status: 200, body: paid },
			{
				method: 'GET',
				path: `${P}/credit-applications`,
				status: 200,
				body: { items: [], has_more: false }
			},
			{
				method: 'POST',
				path: `${P}/payments`,
				status: 201,
				body: { id: PAYMENT_ID, number: 'SP-0001', warnings: ['cash_over_limit'] }
			}
		]);
		await page.goto('/purchase/payables');
		await expect(page.getByTestId('payables-overview')).toBeVisible();
		await page.getByRole('button', { name: 'Pay supplier' }).first().click();
		await page.locator('select[name="supplier_id"]').selectOption({ label: 'Sun Pharma' });
		await page.getByLabel('Amount paid').fill('2500');
		await page.getByLabel('Amount paid').press('Tab');
		await page.getByLabel('Method').selectOption('cash');
		await page.getByRole('button', { name: 'Settle oldest first' }).click();
		await page.getByRole('button', { name: 'Record payment' }).click();
		await expect(page.getByText(/40A\(3\)/)).toBeVisible();
		await expect(page).toHaveURL(new RegExp(`/purchase/payments/${PAYMENT_ID}$`));
		const sent = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path === `${P}/payments`
		);
		const body = JSON.parse(sent?.body ?? '{}');
		expect(body).toMatchObject({ supplier_id: SUPPLIER_ID, amount_paise: 250_000, method: 'cash' });
		// the oldest bill (due 1 Nov) in full, the rest against the next, whatever order the list showed them in
		// (the older one is an opening bill of the old books: Go is told so)
		expect(body.applications).toHaveLength(2);
		expect(body.applications).toEqual(
			expect.arrayContaining([
				{ target_kind: 'opening', target_id: U(0x12), amount_paise: 200_000 },
				{ target_kind: 'bill', target_id: U(0x11), amount_paise: 50_000 }
			])
		);
	});

	test('list and open records have no critical or serious accessibility violations', async ({
		page
	}) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		await serveOrder();
		for (const path of ['/purchase/orders', `/purchase/orders/${ORDER_ID}`]) {
			await page.goto(path);
			await expect(page.getByText('PO-0001 · Sun Pharma').first()).toBeVisible();
			await settleForScan(page);
			const results = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
				.include('main')
				.analyze();
			const blocking = results.violations.filter(
				(v) => v.impact === 'critical' || v.impact === 'serious'
			);
			expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
		}
	});
});

test.describe('Purchase: packing material, returns and job work', () => {
	const MATERIAL_ID = U(0x21);
	const NOTE_ID = U(0x22);
	const CHALLAN_ID = U(0x23);

	test('stock of packing material is put right with an adjustment and a reason', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		const open = fakePurchaseMaterial({
			id: MATERIAL_ID,
			name: 'Carton 10x10',
			unit: 'pcs',
			quantity_on_hand: 120,
			is_active: true
		});
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/materials`,
				status: 200,
				body: { items: [open], has_more: false }
			},
			{ method: 'GET', path: `${P}/materials/${MATERIAL_ID}`, status: 200, body: open },
			{
				method: 'GET',
				path: `${P}/materials/${MATERIAL_ID}/movements`,
				status: 200,
				body: { items: [], has_more: false }
			},
			{
				method: 'POST',
				path: `${P}/materials/${MATERIAL_ID}/adjustments`,
				status: 200,
				body: { ...open, quantity_on_hand: 115 }
			}
		]);
		await page.goto(`/purchase/materials/${MATERIAL_ID}`);
		const detail = page.getByTestId('material-detail');
		await expect(detail.getByText('120 pcs')).toBeVisible();
		await footer(page, 'material-detail').getByRole('button', { name: 'Adjust stock' }).click();
		await page.getByLabel(/Change in quantity/).fill('-5');
		await page.getByLabel(/Change in quantity/).press('Tab');
		await page.getByLabel('Reason').fill('Count after the festival run');
		await page.getByRole('button', { name: 'Adjust stock' }).last().click();
		await expect(detail.getByText('115 pcs')).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/adjustments') && c.body);
		expect(JSON.parse(sent?.body ?? '{}')).toEqual({
			delta: -5,
			reason: 'Count after the festival run'
		});
	});

	test('a return awaits the supplier credit; recording its number marks it credited', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
		await serveNoApplications();
		const open = fakeDebitNote({
			id: NOTE_ID,
			number: 'DN-0001',
			supplier_name: 'Sun Pharma',
			reason: 'expired',
			supplier_credit_ref: ''
		});
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/debit-notes`,
				status: 200,
				body: { items: [open], has_more: false }
			},
			{ method: 'GET', path: `${P}/debit-notes/${NOTE_ID}`, status: 200, body: open },
			{
				method: 'POST',
				path: `${P}/debit-notes/${NOTE_ID}/credit-notes`,
				status: 200,
				body: { ...open, supplier_credit_ref: 'CN-77' }
			}
		]);
		await page.goto(`/purchase/returns/${NOTE_ID}`);
		const detail = page.getByTestId('debit-note-detail');
		await expect(detail.getByText('Awaiting credit')).toBeVisible();
		await footer(page, 'debit-note-detail')
			.getByRole('button', { name: "Record supplier's credit note" })
			.click();
		await page.getByLabel(/Credit note number/).fill('CN-77');
		await page.getByRole('button', { name: 'Record credit note' }).click();
		await expect(detail.getByText('Credited').first()).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/credit-notes') && c.body);
		expect(JSON.parse(sent?.body ?? '{}')).toEqual({ supplier_credit_ref: 'CN-77' });
	});

	test('what a job worker returns is recorded against the challan, line by line', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: [...MANAGER, 'purchase.jobwork.manage']
		});
		const line = {
			line_no: 1,
			material_id: MATERIAL_ID,
			description: 'Carton 10x10',
			uqc: 'PCS',
			qty_sent: 100,
			value_paise: 500_000,
			qty_returned: 0,
			qty_consumed: 0,
			balance: 100
		};
		const open = fakeChallan({
			id: CHALLAN_ID,
			number: 'JW-0001',
			job_worker_name: 'Print Works',
			state: 'open',
			lines: [line],
			receipts: []
		});
		await registerMocks([
			{
				method: 'GET',
				path: `${P}/job-work-challans`,
				status: 200,
				body: { items: [{ ...open, value_paise: 500_000 }], has_more: false }
			},
			{ method: 'GET', path: `${P}/job-work-challans/${CHALLAN_ID}`, status: 200, body: open },
			{ method: 'GET', path: `${P}/job-work-balances`, status: 200, body: { items: [] } },
			{
				method: 'POST',
				path: `${P}/job-work-challans/${CHALLAN_ID}/receipts`,
				status: 200,
				body: {
					...open,
					state: 'closed',
					lines: [{ ...line, qty_returned: 90, qty_consumed: 10, balance: 0 }]
				}
			}
		]);
		await page.goto(`/purchase/job-work/${CHALLAN_ID}`);
		const detail = page.getByTestId('job-work-challan-detail');
		await expect(detail.getByText('Open', { exact: true })).toBeVisible();
		await footer(page, 'job-work-challan-detail')
			.getByRole('button', { name: 'Receive from job worker' })
			.click();
		const returned = page.getByLabel(/^Returned/);
		await returned.fill('90');
		await returned.press('Tab');
		const consumed = page.getByLabel(/^Consumed/);
		await consumed.fill('10');
		await consumed.press('Tab');
		await page.getByRole('button', { name: 'Record receipt' }).click();
		await expect(detail.getByText('Closed', { exact: true })).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/receipts') && c.body);
		expect(JSON.parse(sent?.body ?? '{}').lines).toEqual([
			{ line_no: 1, qty_returned: 90, qty_consumed: 10 }
		]);
	});
});

function ageing() {
	const b = (count: number, amount_paise: number) => ({ count, amount_paise });
	return {
		not_due: b(1, 300_000),
		days_1_15: b(0, 0),
		days_16_30: b(1, 200_000),
		days_31_60: b(0, 0),
		over_60: b(0, 0),
		due_soon: b(0, 0)
	};
}

test.describe('Purchase: fit', () => {
	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await serveOrder(
				order({ state: 'placed' }),
				Array.from({ length: 30 }, (_, i) =>
					fakePurchaseOrder({ ...order(), id: U(0x100 + i), number: `PO-${1000 + i}` })
				)
			);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGER });
			await serveNoApplications();
			await page.goto(`/purchase/orders/${ORDER_ID}`);
			await screen.expectScreen(page, page.getByTestId('purchase-order-detail'));
		});
	}
});
