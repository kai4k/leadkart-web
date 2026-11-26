import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { FIT_SCREENS } from './helpers/screens';
import { TEST_TENANT_ID } from './helpers/fake-jwt';

/**
 * Orders and Quotations (/orders/{orders|quotations}/{id?}): Go's keyset lists, the order's state machine and its
 * writes, and the quote flow that makes an order. Every fixture is a Go contract answer.
 *
 *   List:      newest first, the status and placed-day filters on the request, a customer link narrows the list
 *   Order:     one next action per state (ADR 0074 answer written into the record), pack refusals read per code,
 *              404 outside the lead scope is the not-found state, the consignment note is a linked record
 *   Quotation: draft can be revised, rejected with a reason, approved (opens the order)
 *   Fit:       no scroll of the screen from 1280 x 585 up
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000006${String(n).padStart(2, '0')}`;
const PERMS = [
	'orders.orders.read',
	'orders.orders.manage',
	'orders.quotations.read',
	'orders.quotations.manage',
	'orders.payments.read',
	'orders.payments.record',
	'orders.invoices.read',
	'crm.leads.read'
];

const item = {
	product_id: U(50),
	sku: 'AMX-500',
	description: 'Amoxicillin 500 mg capsule, strip of 10',
	quantity: 10,
	unit_sale_paise: 12_500,
	gst_rate_bps: 1200
};
const order = (n: number, state: string, over: Record<string, unknown> = {}) => ({
	id: U(n),
	tenant_id: TEST_TENANT_ID,
	approved_quotation_id: U(30 + n),
	customer_lead_id: U(40),
	state,
	items: [item],
	subtotal_paise: 125_000,
	tax_paise: 15_000,
	grand_total_paise: 140_000,
	created_at: '2026-11-24T10:00:00Z',
	...over
});
const quotation = (n: number, state: string, over: Record<string, unknown> = {}) => ({
	id: U(n),
	tenant_id: TEST_TENANT_ID,
	customer_lead_id: U(40),
	state,
	revision_number: 2,
	items: [item],
	created_at: '2026-11-24T10:00:00Z',
	...over
});
const empty = { items: [], has_more: false };

async function open(page: Page, path: string, permissions = PERMS) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Orders: the list', () => {
	test.beforeEach(async () => resetMock());

	test('/orders opens the orders list; a row opens its order beside the list', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/orders',
				status: 200,
				body: { items: [order(1, 'confirmed'), order(2, 'packed')], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}`,
				status: 200,
				body: order(1, 'confirmed')
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/payments`,
				status: 200,
				body: { payments: [] }
			}
		]);
		await open(page, '/orders');
		await expect(page).toHaveURL(/\/orders\/orders$/);
		const list = page.getByTestId('orders-list');
		await expect(list.getByText('Confirmed')).toBeVisible();
		await list.getByRole('link').first().click();
		await expect(page).toHaveURL(new RegExp(`/orders/orders/${U(1)}$`));
		await expect(page.getByTestId('order-detail')).toBeVisible();
		await expect(list.getByText('Packed')).toBeVisible();
	});

	test('the status filter and a customer link reach Go as its own parameters', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: empty }
		]);
		await open(page, `/orders/orders?status=confirmed&customer_lead_id=${U(40)}`);
		await expect(page.getByText('No order matches')).toBeVisible();
		const read = (await listMockCalls()).find((c) => c.path === '/api/v1/orders/orders');
		expect(read!.query).toContain('status=confirmed');
		expect(read!.query).toContain(`customer_lead_id=${U(40)}`);
	});

	test('a person who may not read quotations is not offered them', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: empty }
		]);
		await open(page, '/orders/orders', ['orders.orders.read']);
		await expect(
			page
				.getByRole('navigation', { name: 'Orders views' })
				.getByRole('link', { name: 'Quotations' })
		).toHaveCount(0);
		await page.goto('/orders/quotations');
		await expect(page.getByText("This list isn't available")).toBeVisible();
	});

	test('an order outside the lead scope is the not-found state', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: empty },
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(9)}`,
				status: 404,
				body: { error: 'order_not_found', message: 'raw' }
			}
		]);
		await open(page, `/orders/orders/${U(9)}`);
		await expect(page.getByText('This order is no longer available to you.')).toBeVisible();
	});
});

test.describe('Orders: one order', () => {
	test.beforeEach(async () => {
		await resetMock();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/orders',
				status: 200,
				body: { items: [order(1, 'confirmed')], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/payments`,
				status: 200,
				body: { payments: [] }
			}
		]);
	});

	test('packs a confirmed order with Go’s body and shows the order Go answered', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}`,
				status: 200,
				body: order(1, 'confirmed')
			},
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/pack`,
				status: 200,
				body: order(1, 'packed', { packed_at: '2026-11-25T10:00:00Z' })
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Pack order' }).click();
		await page.getByLabel('Carrier').fill('VRL Logistics');
		await page.getByLabel('Weight').fill('12.5');
		await page.getByRole('button', { name: 'Mark packed' }).click();
		await expect(page.getByText('Order packed')).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/pack'));
		expect(JSON.parse(sent!.body)).toMatchObject({
			carrier_name: 'VRL Logistics',
			box_count: 1,
			weight_grams: 12_500
		});
		// the answer IS the record: the detail was not read again
		const reads = (await listMockCalls()).filter(
			(c) => c.method === 'GET' && c.path === `/api/v1/orders/orders/${U(1)}`
		);
		expect(reads).toHaveLength(1);
	});

	test('a pack Go refuses (expired stock) is said in the dialog, and the order stays confirmed', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}`,
				status: 200,
				body: order(1, 'confirmed')
			},
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/pack`,
				status: 422,
				body: { error: 'batch_expired', message: 'raw' }
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Pack order' }).click();
		await page.getByLabel('Carrier').fill('DTDC');
		await page.getByLabel('Weight').fill('3');
		await page.getByRole('button', { name: 'Mark packed' }).click();
		await expect(page.getByText(/no batch on the order has expired/)).toBeVisible();
		await expect(page.getByTestId('order-detail').getByText('Confirmed').first()).toBeVisible();
	});

	test('cancels with a reason', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}`,
				status: 200,
				body: order(1, 'confirmed')
			},
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/cancel`,
				status: 200,
				body: order(1, 'cancelled', { cancellation_reason: 'Customer withdrew' })
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Cancel order' }).click();
		await page.getByLabel(/why is it cancelled/i).fill('Customer withdrew');
		await page.getByRole('button', { name: 'Cancel order' }).last().click();
		await expect(page.getByText('Order cancelled')).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/cancel'));
		expect(JSON.parse(sent!.body)).toEqual({ reason: 'Customer withdrew' });
	});

	test('the consignment note is a linked record, and an invoiced order has no step here', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}`,
				status: 200,
				body: order(1, 'invoiced', { invoice_id: U(70), consignment_note_id: U(71) })
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/invoice`,
				status: 200,
				body: {
					id: U(70),
					order_id: U(1),
					number_display: 'INV-2041',
					items: [item],
					subtotal_paise: 125_000,
					tax_paise: 15_000,
					grand_total_paise: 140_000,
					issued_at: '2026-11-25T10:00:00Z'
				}
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await expect(page.getByText('INV-2041')).toBeVisible();
		await expect(page.getByRole('link', { name: 'Consignment note' })).toBeVisible();
		await expect(
			page.getByRole('button', { name: /Pack order|Generate invoice|Confirm order/ })
		).toHaveCount(0);
	});
});

test.describe('Quotations', () => {
	test.beforeEach(async () => {
		await resetMock();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/quotations',
				status: 200,
				body: { items: [quotation(1, 'draft')], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/quotations/${U(1)}`,
				status: 200,
				body: quotation(1, 'draft')
			}
		]);
	});

	test('a draft is approved into an order, which then opens', async ({ page }) => {
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/orders/quotations/${U(1)}/approve`,
				status: 200,
				body: { order_id: U(5) }
			},
			{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: empty },
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(5)}`,
				status: 200,
				body: order(5, 'quotation_approved')
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(5)}/payments`,
				status: 200,
				body: { payments: [] }
			}
		]);
		await open(page, `/orders/quotations/${U(1)}`);
		await page.getByRole('button', { name: 'Approve' }).click();
		await expect(page).toHaveURL(new RegExp(`/orders/orders/${U(5)}$`));
		await expect(page.getByTestId('order-detail')).toBeVisible();
	});

	test('rejects a draft only with a reason', async ({ page }) => {
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/orders/quotations/${U(1)}/reject`,
				status: 200,
				body: quotation(1, 'rejected', { rejection_reason: 'Price too high' })
			}
		]);
		await open(page, `/orders/quotations/${U(1)}`);
		await page.getByRole('button', { name: 'Reject' }).click();
		await page.getByLabel(/why is it rejected/i).fill('Price too high');
		await page.getByRole('button', { name: 'Reject' }).last().click();
		await expect(page.getByText('Quotation rejected')).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/reject'));
		expect(JSON.parse(sent!.body)).toEqual({ reason: 'Price too high' });
	});

	test('a person who may only read quotations sees no action', async ({ page }) => {
		await open(page, `/orders/quotations/${U(1)}`, [
			'orders.orders.read',
			'orders.quotations.read'
		]);
		await expect(page.getByTestId('quotation-detail')).toBeVisible();
		await expect(
			page.getByRole('button', { name: /Approve|Reject|Revise|New quotation/ })
		).toHaveCount(0);
	});
});

test.describe('Orders: fit', () => {
	for (const screen of FIT_SCREENS) {
		test(`${screen.name}: the screen does not scroll`, async ({ page }) => {
			await resetMock();
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/orders',
					status: 200,
					body: {
						items: Array.from({ length: 30 }, (_, i) => order(i + 1, 'confirmed')),
						has_more: false
					}
				},
				{
					method: 'GET',
					path: `/api/v1/orders/orders/${U(1)}`,
					status: 200,
					body: order(1, 'confirmed')
				},
				{
					method: 'GET',
					path: `/api/v1/orders/orders/${U(1)}/payments`,
					status: 200,
					body: { payments: [] }
				}
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, `/orders/orders/${U(1)}`);
			await expect(page.getByTestId('order-detail')).toBeVisible();
			const m = await page.evaluate(() => {
				const s = document.querySelector('[data-shell="screen"]')!;
				return {
					scroll: s.scrollHeight,
					client: s.clientHeight,
					inline: s.scrollWidth - s.clientWidth
				};
			});
			expect(m.scroll, 'screen scrollHeight').toBeLessThanOrEqual(m.client);
			expect(m.inline, 'no sideways scroll').toBeLessThanOrEqual(0);
		});
	}
});
