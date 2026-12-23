import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { SCREEN_SAMPLES } from './helpers/screens';
import { TEST_TENANT_ID } from './helpers/fake-jwt';
import {
	FAKE_NOW,
	fake,
	fakeCreditNote,
	fakeCustomerAccount,
	fakeInvoice,
	fakeInvoiceTaxLine,
	fakeLead,
	fakeOrder,
	fakeOrderLine,
	fakePage,
	fakePayment,
	fakeReceivable,
	fakeProduct,
	fakeQuotation,
	type Overrides
} from '../support/fake/playwright.ts';
import type { z } from 'zod';
import {
	CreditNoteLineDto,
	MintCreditNoteResponse,
	OrderAdvanceDto,
	type OrderDto,
	OrderStockDto,
	OrderReceivableDto,
	CreatedNumberResponse,
	StockShortfallDto,
	type PaymentDto,
	RecordPaymentResponse,
	type QuotationDto,
	QuotationPricingRulesDto
} from '../../src/lib/api/generated/openapi-zod.ts';

/**
 * Orders and Quotations (/orders/{orders|quotations}/{id?}): Go's keyset lists, the order's state machine and its
 * writes, and the quote flow that makes an order. Every fixture is a Go contract answer.
 *
 *   List:      newest first, the status and placed-day filters on the request, a customer link narrows the list
 *   Order:     one next action per state (ADR 0074 answer written into the record), pack refusals read per code,
 *              404 outside the lead scope is the not-found state, the consignment note is a linked record
 *   Money:     token payment, confirm, invoice (a 204 is committed), balance at what is due after credit notes,
 *              a payment's 204, credit note; payments never read without orders.payments.read
 *   Quotation: created on a lead with a product (opens), revised, rejected with a reason, approved (opens the order)
 *   Fit:       no scroll of the screen from 1280 x 768 up; below, every control reachable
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

/**
 * The one line every bill here carries: product 50, ten strips at ₹125 with 18% GST. So an order's money is
 * ₹1,250 + ₹225 = ₹1,475 (the generator totals the lines, each head half up), which the balance test below counts
 * down from.
 */
const item = fakeOrderLine(
	{
		product_id: U(50),
		quantity: 10,
		unit_sale_paise: 12_500,
		list_rate_paise: 12_500,
		discount_bps: 0,
		rate_overridden: false,
		gst_rate_bps: 1800
	},
	{ seed: 'orders.spec: the one line' }
);
/** Order `n` of the signed-in company in `state`, with the one line; the rest is generated from Go's contract. */
const order = (
	n: number,
	state: z.output<typeof OrderDto>['state'],
	over: Overrides<typeof OrderDto> = {}
) => fakeOrder({ id: U(n), tenant_id: TEST_TENANT_ID, state, items: [item], ...over });
const quotation = (
	n: number,
	state: z.output<typeof QuotationDto>['state'],
	over: Overrides<typeof QuotationDto> = {}
) => fakeQuotation({ id: U(n), tenant_id: TEST_TENANT_ID, state, items: [item], ...over });
/** Go's keyset page of exactly these rows. */
const listOf = <T>(...rows: T[]) =>
	fakePage((i) => rows[i] as T, rows.length, { sort: 'created:desc' });
const empty = listOf();
/** The invoice of order `orderId`: INV-2041, the one line (the generator totals it as the order does). */
const invoice = (orderId: string) =>
	fakeInvoice({ id: U(70), order_id: orderId, number_display: 'INV-2041', items: [item] });

async function open(page: Page, path: string, permissions = PERMS) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	// an order holds its receipts and what was set against its invoice: empty unless the test serves them first
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/orders/receipts',
			status: 200,
			body: { items: [], has_more: false, sort: 'date:desc' }
		},
		{
			method: 'GET',
			path: '/api/v1/orders/credit-applications',
			status: 200,
			body: { items: [], has_more: false }
		}
	]);
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Orders: the list', () => {
	test('/orders opens the orders list; a row opens its order beside the list', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/orders',
				status: 200,
				body: listOf(order(1, 'confirmed'), order(2, 'packed'))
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
				body: { has_more: false, payments: [] }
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
			},
			// the payments are read beside the order (in parallel): the same 404
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(9)}/payments`,
				status: 404,
				body: { error: 'order_not_found', message: 'raw' }
			}
		]);
		await open(page, `/orders/orders/${U(9)}`);
		// Go's code has its own line (code-copy wins over the pane's generic 404 line)
		await expect(page.getByText(/This order isn't in your view any more/)).toBeVisible();
	});
});

test.describe('Orders: one order', () => {
	test.beforeEach(async () => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/orders',
				status: 200,
				body: listOf(order(1, 'confirmed'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/payments`,
				status: 200,
				body: { has_more: false, payments: [] }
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
				body: order(1, 'packed')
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
				body: order(1, 'confirmed', { stock_state: 'held' })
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
		// Go's code has its own line, one that reads right for a pack as for stock received (code-copy)
		await expect(page.getByText(/A batch has expired/)).toBeVisible();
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

	test('cancel is disabled while the order is dispatching', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}`,
				status: 200,
				body: order(1, 'dispatching', { invoice_id: U(70), consignment_note_id: U(71) })
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/credit-notes`,
				status: 200,
				body: { has_more: false, credit_notes: [] }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/write-offs`,
				status: 200,
				body: { items: [], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/invoice`,
				status: 200,
				body: invoice(U(1))
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		const detail = page.getByTestId('order-detail');
		await expect(detail.getByText('Dispatching').first()).toBeVisible();
		await expect(detail.getByRole('button', { name: 'Cancel order' })).toBeDisabled();
		await expect(page.getByTestId('cancel-blocked')).toContainText(/being dispatched/i);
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
				path: `/api/v1/orders/orders/${U(1)}/credit-notes`,
				status: 200,
				body: { has_more: false, credit_notes: [] }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/write-offs`,
				status: 200,
				body: { items: [], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/invoice`,
				status: 200,
				body: invoice(U(1))
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await expect(page.getByText('INV-2041')).toBeVisible();
		// the link opens the note in the Dispatch app, beside the list of every note (RW2-M12)
		await expect(page.getByRole('link', { name: 'Consignment note' })).toHaveAttribute(
			'href',
			`/dispatch/all/${U(71)}`
		);
		await expect(
			page.getByRole('button', { name: /Pack order|Generate invoice|Confirm order/ })
		).toHaveCount(0);
	});

	test('an invoiced order says where the supply is made, its tax by head, and the invoice its HSN summary', async ({
		page
	}) => {
		// a supply between states: Go's heads are IGST, and the invoice's summary is stored with it
		const igst = { place_of_supply: '27', igst_paise: 22_500, cgst_paise: 0 };
		const line = { ...item, hsn: '30049099' };
		const inv = fakeInvoice({
			id: U(70),
			order_id: U(1),
			number_display: 'INV-2041',
			items: [line],
			...igst,
			tax_lines: [
				fakeInvoiceTaxLine({
					hsn_code: '30049099',
					quantity: 10,
					cgst_paise: 0,
					sgst_paise: 0,
					igst_paise: 22_500,
					tax_amount_paise: 22_500
				})
			]
		});
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}`,
				status: 200,
				body: order(1, 'invoiced', { invoice_id: U(70), items: [line], ...igst })
			},
			{
				method: 'GET',
				path: '/api/v1/orders/orders',
				status: 200,
				body: listOf(order(1, 'invoiced'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/credit-notes`,
				status: 200,
				body: { has_more: false, credit_notes: [] }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}/write-offs`,
				status: 200,
				body: { items: [], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/orders/orders/${U(1)}/invoice`, status: 200, body: inv }
		]);
		await open(page, `/orders/orders/${U(1)}`);
		const detail = page.getByTestId('order-detail');
		await expect(detail).toContainText('Maharashtra (27)');
		const lines = detail.getByTestId('line-items');
		await expect(lines).toContainText('IGST');
		await expect(lines).toContainText('HSN');
		await expect(lines.getByText('CGST')).toHaveCount(0);
		const summary = detail.getByTestId('invoice-tax-lines');
		await expect(summary).toContainText('30049099');
		await expect(summary).toContainText('₹225.00');
		// GSTR-1 table 12 also wants the unit and the quantity (GOR-M7)
		await expect(summary.getByRole('columnheader', { name: 'UQC' })).toBeVisible();
		await expect(summary.getByRole('cell', { name: 'PAC' })).toBeVisible();
		await expect(summary.getByRole('cell', { name: '10', exact: true })).toBeVisible();
	});
});

test.describe('Quotations', () => {
	test.beforeEach(async () => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/quotations',
				status: 200,
				body: listOf(quotation(1, 'draft'))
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
				body: { has_more: false, payments: [] }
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

/** An order open beside its list, with what was received and what was credited. */
async function serveOrder(
	o: z.output<typeof OrderDto>,
	extra: { payments?: unknown[]; credit_notes?: unknown[] } = {}
) {
	const id = o.id;
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/orders/orders',
			status: 200,
			body: listOf(o)
		},
		{ method: 'GET', path: `/api/v1/orders/orders/${id}`, status: 200, body: o },
		{
			method: 'GET',
			path: `/api/v1/orders/orders/${id}/payments`,
			status: 200,
			body: { has_more: false, payments: extra.payments ?? [] }
		},
		{
			method: 'GET',
			path: `/api/v1/orders/orders/${id}/invoice`,
			status: 200,
			body: invoice(id)
		},
		{
			method: 'GET',
			path: `/api/v1/orders/orders/${id}/credit-notes`,
			status: 200,
			body: { has_more: false, credit_notes: extra.credit_notes ?? [] }
		},
		{
			method: 'GET',
			path: `/api/v1/orders/orders/${id}/write-offs`,
			status: 200,
			body: { items: [], has_more: false }
		}
	]);
}
/** A 50% advance of the ₹1,000 asked before confirming, `paid` of it received. */
const advanceOf = (paid: number) =>
	fake(
		OrderAdvanceDto,
		{
			mode: 'percent',
			required_paise: 50_000,
			paid_paise: paid,
			met: paid >= 50_000,
			waived: false
		},
		{ seed: 'advance' }
	);
/** What order 1 received: its kind and amount are what the balance counts. */
const payment = (kind: z.output<typeof PaymentDto>['kind'], amount: number) =>
	fakePayment({ id: U(80), order_id: U(1), kind, amount_paise: amount });
/** The caller's own pricing rules (`GET /orders/quotations/pricing-rules`): a rep's 5% under a 15% cap by default. */
const rules = (over: Partial<z.output<typeof QuotationPricingRulesDto>> = {}) =>
	fake(QuotationPricingRulesDto, {
		limit_bps: 500,
		discount_enabled: true,
		cap_bps: 1500,
		rate_override_allowed: false,
		...over
	});
/** The customer account of a quotation's customer (the quotation sheet's credit terms hint reads it). */
const accountOf = (q: { customer_lead_id: string }) => ({
	method: 'GET' as const,
	path: `/api/v1/orders/customer-accounts/${q.customer_lead_id}`,
	status: 200,
	body: fakeCustomerAccount({ customer_lead_id: q.customer_lead_id, effective_terms_days: 30 })
});
/** Go's receivable of order 1's invoice (₹1,475 billed): what it still owes is Go's figure, never the web's sum. */
const owing = (outstanding: number) =>
	fake(OrderReceivableDto, {
		billed_paise: 147_500,
		received_paise: 50_000,
		credited_paise: 147_500 - 50_000 - outstanding,
		written_off_paise: 0,
		outstanding_paise: outstanding
	});
/** The customer's open invoice the receipt sheet lists: order 1's, owing `outstanding`. */
const openInvoice = (outstanding: number) =>
	fakeReceivable({
		document_id: U(70),
		document_kind: 'invoice',
		invoice_number: 'INV-2041',
		issued_at: '2026-11-01T10:00:00+05:30',
		due_on: '2026-12-01',
		outstanding_paise: outstanding
	});
/** A credit note against order 1's invoice, for `amount`. */
const creditNote = (amount: number) =>
	fakeCreditNote({ id: U(81), order_id: U(1), invoice_id: U(70), amount_paise: amount });
const sentTo = async (suffix: string) =>
	JSON.parse(
		(await listMockCalls()).find((c) => c.method === 'POST' && c.path.endsWith(suffix))!.body
	);

// RW2-M24: every money write of an order, each with the body Go takes and the answer it gives (ADR 0074)
test.describe('Orders: the money writes', () => {
	test('an advance is a receipt for the order, in paise, and the order Go moves by event fills the page', async ({
		page
	}) => {
		await serveOrder(order(1, 'quotation_approved', { advance: advanceOf(0) }));
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/orders/receipts',
				status: 201,
				body: fake(CreatedNumberResponse, { id: U(83), number: 'RCT-0001' })
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Record advance' }).click();
		await page.getByLabel('Amount').fill('500');
		await page.getByLabel('Reference (UTR or transaction number)').fill('UTR-1');
		// the order takes the receipt as its token a moment later: the next read of it is token_paid
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(1)}`,
				status: 200,
				body: order(1, 'token_paid')
			}
		]);
		await page.getByRole('button', { name: 'Record receipt' }).click();
		await expect(page.getByText('Receipt RCT-0001 recorded')).toBeVisible();
		const sent = await sentTo('/orders/receipts');
		expect(sent).toMatchObject({
			customer_lead_id: order(1, 'quotation_approved').customer_lead_id,
			order_id: U(1),
			method: 'upi',
			amount_paise: 50_000,
			reference: 'UTR-1'
		});
		expect(sent.applications).toBeUndefined();
		await expect(page.getByRole('button', { name: 'Confirm order' })).toBeVisible();
	});

	test('choosing Cheque hands the customer to the cheque register, and neither the name nor the amount is in the address', async ({
		page
	}) => {
		await serveOrder(
			order(1, 'quotation_approved', { customer_name: 'Gupta Pharma', advance: advanceOf(0) })
		);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/receivables', status: 200, body: listOf() },
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf() }
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Record advance' }).click();
		await page.getByLabel('Amount').fill('500');
		await page.getByRole('heading', { name: 'Record advance' }).click(); // leave the field: its amount is read
		await page.getByRole('dialog').getByLabel('Method').selectOption('cheque');
		const sheet = page.getByRole('dialog', { name: 'Log a cheque' });
		await expect(sheet).toBeVisible();
		await expect(page).toHaveURL(/\/payments\/due$/);
		await expect(sheet.getByRole('combobox', { name: /Customer/ })).toContainText('Gupta Pharma');
		await expect(sheet.getByLabel('Amount').first()).toHaveValue('500');
		const url = decodeURIComponent(page.url());
		expect(url).not.toContain('Gupta');
		expect(url).not.toContain('cheque_');
		expect(url).not.toContain(order(1, 'quotation_approved').customer_lead_id);
		expect(new URL(page.url()).search).toBe('');
	});

	test('confirm is one press, and its answer moves the order on', async ({ page }) => {
		await serveOrder(order(1, 'token_paid'));
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/confirm`,
				status: 200,
				body: order(1, 'confirmed')
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Confirm order' }).click();
		await expect(page.getByText('Order confirmed')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Pack order' })).toBeVisible();
	});

	test('a credit hold stops the confirm and says why; a person with the override confirms anyway with a reason', async ({
		page
	}) => {
		await serveOrder(order(1, 'token_paid'));
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/confirm`,
				status: 200,
				body: {
					...order(1, 'confirmed'),
					credit_override: {
						reason: 'owner agreed',
						at: new Date(FAKE_NOW).toISOString(),
						by_membership_id: U(90),
						by_name: 'Asha Rao'
					}
				}
			},
			// registered after the success it falls back to: the hold answers the first press only
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/confirm`,
				status: 409,
				body: {
					error: 'credit_hold',
					reasons: ['over_limit', 'overdue'],
					exposure_paise: 150_000,
					limit_paise: 100_000
				},
				times: 1
			}
		]);
		await open(page, `/orders/orders/${U(1)}`, [...PERMS, 'orders.credit.override']);
		await page.getByRole('button', { name: 'Confirm order' }).click();
		const hold = page.getByTestId('credit-hold');
		await expect(hold).toContainText('Over the credit limit, has an invoice overdue');
		await expect(hold).toContainText('Owes ₹1,500.00 against a limit of ₹1,000.00');
		await hold.getByLabel('Why confirm anyway?').fill('owner agreed');
		await hold.getByRole('button', { name: 'Confirm anyway' }).click();
		await expect(page.getByText('Order confirmed')).toBeVisible();
		// who let it past the hold is named, from Go's own answer (no members lookup)
		await expect(page.getByText(/Asha Rao: owner agreed/)).toBeVisible();
		const presses = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path.endsWith('/confirm')
		);
		expect(presses.map((c) => JSON.parse(c.body))).toEqual([
			{},
			{ credit_override_reason: 'owner agreed' }
		]);
	});

	test('a refused override stays on the reason field and keeps the hold in view (credit_override_denied)', async ({
		page
	}) => {
		await serveOrder(order(1, 'token_paid'));
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/confirm`,
				status: 403,
				body: { error: 'credit_override_denied' },
				times: 1
			},
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/confirm`,
				status: 409,
				body: { error: 'credit_hold', reasons: ['on_hold'], exposure_paise: 0, limit_paise: 0 },
				times: 1
			}
		]);
		await open(page, `/orders/orders/${U(1)}`, [...PERMS, 'orders.credit.override']);
		await page.getByRole('button', { name: 'Confirm order' }).click();
		const hold = page.getByTestId('credit-hold');
		// the hold is said before the reason is typed into it: a field typed into while the answer is still being drawn is
		// drawn over (WebKit on a loaded runner), and the second press would carry no reason
		await expect(hold).toContainText('On a manual hold');
		await hold.getByLabel('Why confirm anyway?').fill('owner agreed');
		await hold.getByRole('button', { name: 'Confirm anyway' }).click();
		await expect(hold).toContainText('needs the credit override permission');
		await expect(page.getByTestId('confirm-failure')).toHaveCount(0);
		await expect(hold.getByLabel('Why confirm anyway?')).toHaveValue('owner agreed');
	});

	test('a person without the override is told to ask for it, and no way past the hold is offered', async ({
		page
	}) => {
		await serveOrder(order(1, 'token_paid'));
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/confirm`,
				status: 409,
				body: { error: 'credit_hold', reasons: ['on_hold'], exposure_paise: 0, limit_paise: 0 }
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Confirm order' }).click();
		const hold = page.getByTestId('credit-hold');
		await expect(hold).toContainText('On a manual hold');
		await expect(hold.getByRole('button', { name: 'Confirm anyway' })).toHaveCount(0);
		await expect(hold).toContainText('Ask someone who can override a credit hold');
	});

	test('an invoice Go commits with a 204 is a success, and the order is read again (RW2-I1)', async ({
		page
	}) => {
		await serveOrder(order(1, 'packed'));
		await registerMocks([
			{ method: 'POST', path: `/api/v1/orders/orders/${U(1)}/invoice`, status: 204 }
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Generate invoice' }).click();
		await expect(page.getByText('Invoice issued')).toBeVisible();
		await expect
			.poll(
				async () =>
					(await listMockCalls()).filter(
						(c) => c.method === 'GET' && c.path === `/api/v1/orders/orders/${U(1)}`
					).length
			)
			.toBeGreaterThan(1);
	});

	test("the balance is offered at what is due: Go's receivable (RW2-I3, APR-I9)", async ({
		page
	}) => {
		await serveOrder(order(1, 'delivered', { invoice_id: U(70), receivable: owing(70_000) }), {
			payments: [payment('full', 50_000)],
			credit_notes: [creditNote(20_000)]
		});
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/orders/receipts',
				status: 201,
				body: fake(CreatedNumberResponse, { id: U(82), number: 'RCT-0002' })
			},
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(openInvoice(70_000))
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await expect(page.getByTestId('order-paid')).toContainText('Due ₹700');
		await page.getByRole('button', { name: 'Record receipt' }).click();
		await expect(page.getByLabel('Amount')).toHaveValue(/^700/);
		await page.getByRole('button', { name: 'Record receipt' }).last().click();
		await expect(page.getByText('Receipt RCT-0002 recorded')).toBeVisible();
		// the whole receipt is set against the order's invoice: it owes exactly what was typed
		expect(await sentTo('/orders/receipts')).toMatchObject({
			method: 'upi',
			amount_paise: 70_000,
			applications: [{ target_kind: 'invoice', amount_paise: 70_000 }]
		});
	});

	test('an overpaid invoice is paid back to its order as a refund, in paise, once', async ({
		page
	}) => {
		await serveOrder(order(1, 'delivered', { invoice_id: U(70), receivable: owing(-25_000) }), {
			payments: [payment('full', 50_000)]
		});
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/payments`,
				status: 201,
				body: fake(RecordPaymentResponse, { payment_id: U(84) })
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Refund', exact: true }).first().click();
		await expect(page.getByLabel('Amount')).toHaveValue(/^250/);
		await expect(page.getByText('At most ₹250.00').first()).toBeVisible();
		await page.getByRole('dialog').getByRole('button', { name: 'Refund', exact: true }).click();
		await expect(page.getByText('Refund recorded')).toBeVisible();
		const calls = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path.endsWith('/payments')
		);
		expect(calls).toHaveLength(1);
		// the refund names the day it was paid, never the instant
		const sent = JSON.parse(calls[0]!.body);
		expect(sent).toMatchObject({ kind: 'refund', amount_paise: 25_000 });
		expect(sent.paid_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect(sent.received_at).toBeUndefined();
	});

	for (const [code, said] of [
		['date_in_future', "That date can't be after today."],
		['before_money', 'This is before the money came in.'],
		['conflicts_with_received_at', 'This day does not match the time it was paid.']
	] as const) {
		test(`a refund Go dates wrongly (${code}) is said on its day, and nothing else is cleared`, async ({
			page
		}) => {
			await serveOrder(order(1, 'delivered', { invoice_id: U(70), receivable: owing(-25_000) }), {
				payments: [payment('full', 50_000)]
			});
			await registerMocks([
				{
					method: 'POST',
					path: `/api/v1/orders/orders/${U(1)}/payments`,
					status: 422,
					body: {
						error: 'validation_failed',
						message: 'invalid',
						errors: { paid_on: [code] }
					}
				}
			]);
			await open(page, `/orders/orders/${U(1)}`);
			await page.getByRole('button', { name: 'Refund', exact: true }).first().click();
			const dialog = page.getByRole('dialog');
			await dialog.getByRole('button', { name: 'Refund', exact: true }).click();
			await expect(dialog.getByText(said)).toBeVisible();
			await expect(dialog.getByLabel('Amount')).toHaveValue(/^250/);
		});
	}

	test('a receipt on the balance is a success and closes the dialog (RW2-I1)', async ({ page }) => {
		await serveOrder(order(1, 'delivered', { invoice_id: U(70), receivable: owing(90_000) }), {
			payments: [payment('full', 50_000)]
		});
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/orders/receipts',
				status: 201,
				body: fake(CreatedNumberResponse, { id: U(82), number: 'RCT-0003' })
			},
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(openInvoice(90_000))
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Record receipt' }).click();
		// the sheet is a lazy chunk: its own button is the last one only once it has opened
		await expect(page.getByLabel('Amount')).toBeVisible();
		await page.getByRole('button', { name: 'Record receipt' }).last().click();
		await expect(page.getByText('Receipt RCT-0003 recorded')).toBeVisible();
		await expect(page.getByRole('dialog')).toHaveCount(0);
	});

	test('a credit note credits invoice lines by taxable value, packs at the sale rate, and is named by the number Go answers (GOR-I6)', async ({
		page
	}) => {
		await serveOrder(order(1, 'invoiced', { invoice_id: U(70) }));
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/credit-notes`,
				status: 201,
				body: fake(MintCreditNoteResponse, { credit_note_id: U(81), number_display: 'CN-0007' })
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await page.getByRole('button', { name: 'Credit note' }).click();
		const sheet = page.getByRole('dialog', { name: 'Issue credit note' });
		await sheet.getByLabel('Add a line of the invoice').selectOption({ index: 1 });
		await sheet.getByRole('button', { name: 'Add', exact: true }).click();
		const row = sheet.getByTestId('credit-lines-row');
		// two packs back at the line's ₹125.00 sale rate: ₹250.00 before GST, Go works out the heads
		await row.getByLabel('Packs returned').fill('2');
		await row.getByLabel('Packs returned').press('Tab');
		await expect(row.getByLabel('Value credited, before GST')).toHaveValue(/250/);
		await sheet.getByLabel('Reason').fill('Two packs returned');
		await sheet.getByRole('button', { name: 'Issue credit note' }).click();
		await expect(page.getByText('Credit note CN-0007 issued')).toBeVisible();
		expect(await sentTo('/credit-notes')).toEqual({
			reason: 'Two packs returned',
			lines: [{ line: 0, taxable_value_paise: 25_000 }]
		});
	});

	test("a line credited past what it still stands for is said under the lines; the notes print Go's heads", async ({
		page
	}) => {
		const issued = fakeCreditNote({
			id: U(82),
			order_id: U(1),
			invoice_id: U(70),
			number_display: 'CN-0006',
			lines: [
				fake(CreditNoteLineDto, {
					line: 0,
					hsn_code: '30049099',
					gst_rate_bps: 1800,
					taxable_value_paise: 25_000,
					cgst_paise: 2_250,
					sgst_paise: 2_250,
					igst_paise: 0
				})
			]
		});
		await serveOrder(order(1, 'invoiced', { invoice_id: U(70) }), { credit_notes: [issued] });
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(1)}/credit-notes`,
				status: 422,
				body: {
					error: 'credit_note_exceeds_invoice',
					message: 'raw',
					errors: { 'lines[0].taxable_value_paise': ['credit_note_exceeds_invoice'] }
				}
			}
		]);
		await open(page, `/orders/orders/${U(1)}`);
		const printed = page.getByTestId('credit-note-lines');
		await expect(printed).toContainText('HSN 30049099');
		await expect(printed).toContainText('₹22.50');
		await page.getByRole('button', { name: 'Credit note' }).click();
		const sheet = page.getByRole('dialog', { name: 'Issue credit note' });
		await sheet.getByLabel('Add a line of the invoice').selectOption({ index: 1 });
		await sheet.getByRole('button', { name: 'Add', exact: true }).click();
		// what the earlier note credited is no longer the line's to credit
		await expect(sheet.getByTestId('credit-lines-row')).toContainText('₹1,000.00 left to credit');
		await sheet
			.getByTestId('credit-lines-row')
			.getByLabel('Value credited, before GST')
			.fill('900');
		await sheet.getByLabel('Reason').fill('Rate corrected');
		await sheet.getByRole('button', { name: 'Issue credit note' }).click();
		await expect(sheet.getByTestId('credit-lines-row')).toContainText(
			'That is more than the line still stands for.'
		);
	});

	test('a caller without payments.read is never sent to Go for payments (RW2-I4)', async ({
		page
	}) => {
		await serveOrder(order(1, 'confirmed'));
		await open(page, `/orders/orders/${U(1)}`, ['orders.orders.read']);
		await expect(page.getByTestId('order-detail')).toBeVisible();
		await expect(page.getByTestId('order-payments')).toHaveCount(0);
		const reads = (await listMockCalls()).filter((c) => c.path.endsWith('/payments'));
		expect(reads).toHaveLength(0);
	});
});

test.describe('Quotations: the one create action, and a revision', () => {
	/** The customer the quotation names: an open lead of the company, picked by its name. */
	const lead = fakeLead({
		id: U(40),
		tenant_id: TEST_TENANT_ID,
		stage: 'contacted',
		contact_name: 'Gupta Pharma'
	});
	/** The product it adds: its rate and GST are what the quotation sends. */
	const product = fakeProduct({
		id: U(50),
		tenant_id: TEST_TENANT_ID,
		name: 'Amoxil 500',
		default_sale_rate_paise: 4500,
		gst_rate_bps: 1800
	});

	test('a new quotation names a lead and a product, and Go answers its id, which opens', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/quotations', status: 200, body: empty },
			{
				method: 'GET',
				path: '/api/v1/orders/quotations/pricing-rules',
				status: 200,
				body: rules()
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: listOf(lead)
			},
			{
				method: 'GET',
				path: '/api/v1/inventory/products',
				status: 200,
				body: listOf(product)
			},
			{
				method: 'POST',
				path: '/api/v1/orders/quotations',
				status: 201,
				body: { quotation_id: U(9) }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/quotations/${U(9)}`,
				status: 200,
				body: quotation(9, 'draft', { revision_number: 1 })
			},
			// the customer's standard terms, the hint under the credit terms field
			{
				method: 'GET',
				path: `/api/v1/orders/customer-accounts/${U(40)}`,
				status: 200,
				body: fakeCustomerAccount({ customer_lead_id: U(40), effective_terms_days: 30 })
			}
		]);
		await open(page, '/orders/quotations');
		await page.getByRole('button', { name: 'New quotation' }).click();
		// both pickers are typeaheads: open the field, type in its filter box, pick the hit
		await page.getByRole('combobox', { name: /Customer/ }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Gup', { delay: 30 });
		await page.getByRole('option', { name: /Gupta Pharma/ }).click();
		await page.getByRole('combobox', { name: 'Add a product' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Amox', { delay: 30 });
		await page.getByRole('option', { name: /Amoxil 500/ }).click();
		// APR-I8: a new quote shows the caller's own limit, read from Go before anything is saved
		await expect(page.getByText('Your limit is 5%')).toBeVisible();
		await page.getByRole('button', { name: 'Create quotation' }).click();
		await expect(page.getByText('Quotation created')).toBeVisible();
		await expect(page).toHaveURL(new RegExp(`/orders/quotations/${U(9)}$`));
		// price integrity: a line is its product and quantity only; Go prices it from the product master
		expect(await sentTo('/orders/quotations')).toEqual({
			customer_lead_id: U(40),
			items: [{ product_id: U(50), quantity: 1 }]
		});
	});

	test('a customer without a state is named before the quote and on Go’s refusal, each with the way to put it right (BFF 5k)', async ({
		page
	}) => {
		const stateless = fakeLead({
			id: U(40),
			tenant_id: TEST_TENANT_ID,
			stage: 'contacted',
			contact_name: 'Gupta Pharma',
			state_code: undefined,
			state: undefined
		});
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/quotations', status: 200, body: empty },
			{
				method: 'GET',
				path: '/api/v1/orders/quotations/pricing-rules',
				status: 200,
				body: rules()
			},
			{ method: 'GET', path: '/api/v1/crm/leads', status: 200, body: listOf(stateless) },
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: listOf(product) },
			accountOf({ customer_lead_id: stateless.id }),
			// the company's GSTIN is refused first (the later fixture, once), then the customer's state
			{
				method: 'POST',
				path: '/api/v1/orders/quotations',
				status: 422,
				body: {
					error: 'missing_field',
					message: 'raw',
					missing: {
						kind: 'customer',
						record_id: U(40),
						record_name: 'Gupta Pharma',
						field: 'state_code',
						action: 'quoting'
					},
					errors: { customer_lead_id: ['missing_field'] }
				}
			},
			{
				method: 'POST',
				path: '/api/v1/orders/quotations',
				status: 422,
				body: {
					error: 'missing_field',
					message: 'raw',
					missing: {
						kind: 'company',
						record_id: TEST_TENANT_ID,
						record_name: 'Test Pharma',
						field: 'gstin',
						action: 'quoting'
					}
				},
				times: 1
			},
			// first of all, a medicine an import left without its HSN code (Task 14), named on the line Go points at
			// (`errors`): the sentence names it, and it is the one thing said (no field line under the lines, no banner)
			{
				method: 'POST',
				path: '/api/v1/orders/quotations',
				status: 422,
				body: {
					error: 'missing_field',
					message: 'raw',
					missing: {
						kind: 'product',
						record_id: U(50),
						record_name: 'Amoxil 500',
						field: 'hsn_code',
						action: 'quoting'
					},
					errors: { 'items[0].product_id': ['missing_field'] }
				},
				times: 1
			}
		]);
		// a caller who may open the company profile is led there (FWR-M2: the link needs identity.tenants.view)
		await open(page, '/orders/quotations', [
			...PERMS,
			'identity.tenants.view',
			'inventory.catalog.read'
		]);
		await page.getByRole('button', { name: 'New quotation' }).click();
		await page.getByRole('combobox', { name: /Customer/ }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Gup', { delay: 30 });
		// the picker says which lead cannot be quoted yet
		await expect(page.getByRole('option', { name: /Gupta Pharma/ })).toContainText('State not set');
		await page.getByRole('option', { name: /Gupta Pharma/ }).click();
		const stateNote = page.getByTestId('customer-state-missing');
		await expect(stateNote).toContainText('no state yet');
		await expect(
			stateNote.getByRole('link', { name: 'Open the lead to pick its state' })
		).toHaveAttribute('href', `/leads/${U(40)}`);
		await page.getByRole('combobox', { name: 'Add a product' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Amox', { delay: 30 });
		await page.getByRole('option', { name: /Amoxil 500/ }).click();

		await page.getByRole('button', { name: 'Create quotation' }).click();
		const refusal = page.getByTestId('missing-field');
		await expect(refusal).toContainText('Add an HSN to Amoxil 500 to quote it');
		await expect(refusal.getByRole('link', { name: 'Open the medicine' })).toHaveAttribute(
			'href',
			`/inventory/${U(50)}`
		);
		// the note is the refusal's one message: no field line under the lines, no generic banner beside it
		const sheet = page.getByRole('dialog');
		await expect(sheet.getByRole('alert')).toHaveCount(1);
		await expect(sheet.getByText('A record this needs is missing a field')).toHaveCount(0);

		await page.getByRole('button', { name: 'Create quotation' }).click();
		await expect(refusal).toContainText('Add a GSTIN to the company profile to quote');
		await expect(refusal.getByRole('link', { name: 'Open the company profile' })).toHaveAttribute(
			'href',
			'/settings/tenant/statutory'
		);

		await page.getByRole('button', { name: 'Create quotation' }).click();
		await expect(refusal).toContainText('Add a state to Gupta Pharma to quote them');
		await expect(refusal.getByRole('link', { name: 'Open the lead' })).toHaveAttribute(
			'href',
			`/leads/${U(40)}`
		);
	});

	test("a draft's revision sends its lines as product, quantity and discount, and the answer fills the page", async ({
		page
	}) => {
		const draft = quotation(1, 'draft');
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/quotations/pricing-rules',
				status: 200,
				body: rules()
			},
			{
				method: 'GET',
				path: `/api/v1/orders/customer-accounts/${draft.customer_lead_id}`,
				status: 200,
				body: fakeCustomerAccount({
					customer_lead_id: draft.customer_lead_id,
					effective_terms_days: 30
				})
			},
			{
				method: 'GET',
				path: '/api/v1/orders/quotations',
				status: 200,
				body: listOf(quotation(1, 'draft'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/quotations/${U(1)}`,
				status: 200,
				body: quotation(1, 'draft')
			},
			{
				method: 'POST',
				path: `/api/v1/orders/quotations/${U(1)}/revise`,
				status: 200,
				body: quotation(1, 'draft', { revision_number: 3 })
			}
		]);
		await open(page, `/orders/quotations/${U(1)}`);
		await page.getByRole('button', { name: 'Revise' }).click();
		await page.getByLabel('Quantity').fill('12');
		await page.getByLabel('Discount').fill('4');
		// the rep may quote terms of their own; blank is the customer's standard (RCV-I18)
		await page.getByLabel('Credit terms (days, optional)').fill('60');
		await page.getByRole('button', { name: 'Save revision' }).click();
		await expect(page.getByText('Revision saved')).toBeVisible();
		expect(await sentTo('/revise')).toEqual({
			items: [{ product_id: U(50), quantity: 12, discount_bps: 400 }],
			credit_terms_days: 60
		});
		await expect(page.getByTestId('quotation-detail')).toContainText('Revision 3');
	});

	test('a member who may type a rate sends it in place of the discount; one who may not sees no Rate field', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/quotations/pricing-rules',
				status: 200,
				body: rules({ rate_override_allowed: true })
			},
			// the terms field's hint reads the customer's standard (receivables)
			accountOf(quotation(1, 'draft')),
			{
				method: 'GET',
				path: '/api/v1/orders/quotations',
				status: 200,
				body: listOf(quotation(1, 'draft'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/quotations/${U(1)}`,
				status: 200,
				body: quotation(1, 'draft')
			},
			{
				method: 'POST',
				path: `/api/v1/orders/quotations/${U(1)}/revise`,
				status: 200,
				body: quotation(1, 'draft', { revision_number: 3 })
			}
		]);
		await open(page, `/orders/quotations/${U(1)}`);
		await page.getByRole('button', { name: 'Revise' }).click();
		await expect(page.getByLabel('Discount')).toBeVisible();
		await expect(page.getByLabel('Rate')).toHaveCount(0);
		await page.keyboard.press('Escape');

		await open(page, `/orders/quotations/${U(1)}`, [...PERMS, 'orders.quotations.override_rate']);
		await page.getByRole('button', { name: 'Revise' }).click();
		await page.getByLabel('Rate').fill('100');
		await page.getByLabel('Rate').blur();
		await expect(page.getByLabel('Discount')).toBeDisabled();
		await page.getByRole('button', { name: 'Save revision' }).click();
		await expect(page.getByText('Revision saved')).toBeVisible();
		expect(await sentTo('/revise')).toEqual({
			items: [{ product_id: U(50), quantity: 10, unit_rate_paise: 10_000 }]
		});
	});

	// APR-I8: the Rate field follows Go's pricing rules, not the permission alone
	test('where the company prices from the master only, even a member who may type a rate sees no Rate field', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/quotations/pricing-rules',
				status: 200,
				body: rules({ rate_override_allowed: false })
			},
			accountOf(quotation(1, 'draft')),
			{
				method: 'GET',
				path: '/api/v1/orders/quotations',
				status: 200,
				body: listOf(quotation(1, 'draft'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/quotations/${U(1)}`,
				status: 200,
				body: quotation(1, 'draft')
			}
		]);
		await open(page, `/orders/quotations/${U(1)}`, [...PERMS, 'orders.quotations.override_rate']);
		await page.getByRole('button', { name: 'Revise' }).click();
		await expect(page.getByLabel('Discount')).toBeVisible();
		await expect(page.getByLabel('Rate')).toHaveCount(0);
	});

	test('a revision sends the terms the quotation already has (it is whole), and longer terms refused say so on the field', async ({
		page
	}) => {
		const draft = quotation(1, 'draft', { credit_terms_days: 45 });
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/quotations/pricing-rules',
				status: 200,
				body: rules()
			},
			{
				method: 'GET',
				path: `/api/v1/orders/customer-accounts/${draft.customer_lead_id}`,
				status: 200,
				body: fakeCustomerAccount({
					customer_lead_id: draft.customer_lead_id,
					effective_terms_days: 30
				})
			},
			{ method: 'GET', path: '/api/v1/orders/quotations', status: 200, body: listOf(draft) },
			{ method: 'GET', path: `/api/v1/orders/quotations/${U(1)}`, status: 200, body: draft },
			{
				method: 'POST',
				path: `/api/v1/orders/quotations/${U(1)}/revise`,
				status: 200,
				body: quotation(1, 'draft', { revision_number: 3, credit_terms_days: 45 })
			},
			// registered after the success: the refusal answers the first press only
			{
				method: 'POST',
				path: `/api/v1/orders/quotations/${U(1)}/revise`,
				status: 403,
				body: { error: 'credit_terms_need_manage' },
				times: 1
			}
		]);
		await open(page, `/orders/quotations/${U(1)}`);
		await page.getByRole('button', { name: 'Revise' }).click();
		const terms = page.getByLabel('Credit terms (days, optional)');
		await expect(terms).toHaveValue('45');
		await page.getByRole('button', { name: 'Save revision' }).click();
		await expect(terms).toHaveAttribute('aria-invalid', 'true');
		await expect(page.getByText("Longer credit terms than the customer's standard")).toBeVisible();
		await page.getByRole('button', { name: 'Save revision' }).click();
		await expect(page.getByText('Revision saved')).toBeVisible();
		const presses = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path.endsWith('/revise')
		);
		expect(presses.map((c) => JSON.parse(c.body).credit_terms_days)).toEqual([45, 45]);
	});
});

test.describe('Orders: fit', () => {
	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/orders',
					status: 200,
					body: fakePage((i) => order(i + 1, 'confirmed'), 30, { sort: 'created:desc' })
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
					body: { has_more: false, payments: [] }
				}
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, `/orders/orders/${U(1)}`);
			await screen.expectScreen(page, page.getByTestId('order-detail'));
		});
	}
});

const shortStock = (state: 'short' | 'awaiting' | 'held') => ({
	stock_state: state,
	stock: fake(
		OrderStockDto,
		{
			state,
			stalled: false,
			shortfalls:
				state === 'short'
					? [
							fake(
								StockShortfallDto,
								{
									sku: 'PCM-650',
									description: 'Paracetamol 650',
									requested_quantity: 10,
									available_quantity: 4
								},
								{ seed: 'shortfall' }
							)
						]
					: []
		},
		{ seed: 'stock' }
	)
});

test.describe('Orders: credit sales, the advance and the stock', () => {
	const read = (o: z.output<typeof OrderDto>) => ({
		method: 'GET' as const,
		path: `/api/v1/orders/orders/${o.id}`,
		status: 200,
		body: o
	});
	const answers = (step: string, o: z.output<typeof OrderDto>) => ({
		method: 'POST' as const,
		path: `/api/v1/orders/orders/${o.id}/${step}`,
		status: 200,
		body: o
	});

	test('a credit sale confirms with no advance step', async ({ page }) => {
		const due = { ...advanceOf(0), required_paise: 0, met: true };
		await serveOrder(order(1, 'quotation_approved', { advance: due }));
		await registerMocks([answers('confirm', order(1, 'confirmed', { advance: due }))]);
		await open(page, `/orders/orders/${U(1)}`);
		const detail = page.getByTestId('order-detail');
		await expect(detail.getByText('Advance paid')).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Record advance' })).toHaveCount(0);
		await registerMocks([read(order(1, 'confirmed', { advance: due }))]);
		await page.getByRole('button', { name: 'Confirm order' }).click();
		await expect(page.getByText('Order confirmed')).toBeVisible();
	});

	test('an advance due is recorded from the order, then confirmed', async ({ page }) => {
		await serveOrder(order(1, 'quotation_approved', { advance: advanceOf(0) }));
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/orders/receipts',
				status: 201,
				body: fake(CreatedNumberResponse, { id: U(83), number: 'RCT-0001' })
			},
			answers('confirm', order(1, 'confirmed'))
		]);
		await open(page, `/orders/orders/${U(1)}`);
		await expect(page.getByTestId('advance-tray')).toContainText('received');
		await page.getByRole('button', { name: 'Record advance' }).click();
		await page.getByLabel('Reference (UTR or transaction number)').fill('UTR-1');
		await registerMocks([read(order(1, 'token_paid', { advance: advanceOf(50_000) }))]);
		await page.getByRole('button', { name: 'Record receipt' }).click();
		await expect(page.getByText('Receipt RCT-0001 recorded')).toBeVisible();
		// the sheet opened with what is still due
		expect((await sentTo('/orders/receipts')).amount_paise).toBe(50_000);
		await registerMocks([read(order(1, 'confirmed'))]);
		await page.getByRole('button', { name: 'Confirm order' }).click();
		await expect(page.getByText('Order confirmed')).toBeVisible();
	});

	test('confirm without advance asks a reason', async ({ page }) => {
		await serveOrder(order(1, 'quotation_approved', { advance: advanceOf(0) }));
		await registerMocks([answers('confirm', order(1, 'confirmed'))]);
		await open(page, `/orders/orders/${U(1)}`, [...PERMS, 'orders.credit.override']);
		await page.getByRole('button', { name: 'Confirm without advance' }).click();
		const dialog = page.getByRole('alertdialog');
		await dialog.getByLabel('Why confirm anyway?').fill('Trusted buyer');
		await dialog.getByRole('button', { name: 'Confirm order' }).click();
		await expect(page.getByText('Order confirmed')).toBeVisible();
		expect(await sentTo('/confirm')).toMatchObject({ credit_override_reason: 'Trusted buyer' });
	});

	test('a short order shows its lines and tries again', async ({ page }) => {
		await serveOrder(order(1, 'confirmed', shortStock('short')));
		await registerMocks([
			answers('stock-reservations', order(1, 'confirmed', shortStock('awaiting')))
		]);
		await open(page, `/orders/orders/${U(1)}`);
		const tray = page.getByTestId('stock-tray');
		await expect(tray).toContainText('4 of 10 in stock');
		await expect(page.getByRole('button', { name: 'Pack order' })).toBeDisabled();
		await registerMocks([read(order(1, 'confirmed', shortStock('held')))]);
		await tray.getByRole('button', { name: 'Try again' }).click();
		await expect(page.getByRole('button', { name: 'Pack order' })).toBeEnabled();
	});

	test('orders list filters short stock', async ({ page }) => {
		await serveOrder(order(1, 'confirmed', shortStock('short')));
		await open(page, '/orders/orders?stock=short');
		await expect(
			page.getByTestId('orders-list').getByRole('link').getByText('Stock short')
		).toBeVisible();
		const list = (await listMockCalls()).find((c) => c.path === '/api/v1/orders/orders');
		expect(list!.query).toContain('stock=short');
	});

	const trays = [
		['advance', order(1, 'quotation_approved', { advance: advanceOf(10_000) })],
		['stock', order(1, 'confirmed', shortStock('short'))]
	] as const;
	for (const screen of SCREEN_SAMPLES) {
		for (const [name, o] of trays) {
			test(`the order with the ${name} tray, ${screen.name}: ${screen.promise}`, async ({
				page
			}) => {
				await serveOrder(o);
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await open(page, `/orders/orders/${U(1)}`, [...PERMS, 'orders.credit.override']);
				await screen.expectScreen(page, page.getByTestId('order-detail'));
			});
		}
	}
});
