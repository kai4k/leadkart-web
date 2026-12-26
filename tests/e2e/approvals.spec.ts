import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { SCREEN_SAMPLES } from './helpers/screens';
import { TEST_TENANT_ID } from './helpers/fake-jwt';
import {
	fake,
	fakeApproval,
	fakeInvoice,
	fakeOrder,
	fakeOrderLine,
	fakePage,
	fakeQuotation
} from '../support/fake/playwright.ts';
import { PostWriteOffResponse } from '../../src/lib/api/generated/openapi-zod';
import { StockChangeDto } from '../../src/lib/api/generated/contract/schema/StockChangeDto';

/**
 * Discount and write-off approvals (backlog "approvals"): the Approvals app's Discounts and Write-offs sections
 * (`/approvals/{queue|mine}/{discounts|write-offs}/{id?}`), the quotation's "above your limit" tray and its "Ask for
 * approval" sheet, and the order's "Write off balance…" sheet. Every fixture is a Go contract answer.
 *
 *   Queue:     the box asks Go for to_decide and the kind; Approve is the one primary; Reject takes a reason
 *   Quotation: 8% against a 5% limit says so and asks with a reason; a pending request is read-only
 *   Order:     the write-off pre-fills what is owed and posts it (or sends it for approval)
 *   Fit:       no scroll of the screen from 1280 x 768 up; below, every control reachable
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const item = fakeOrderLine(
	{
		product_id: U(50),
		quantity: 10,
		unit_sale_paise: 12_500,
		list_rate_paise: 12_500,
		discount_bps: 0,
		gst_rate_bps: 1800
	},
	{ seed: 'approvals.spec: the one line' }
);
const discountRequest = (over: Record<string, unknown> = {}) =>
	fakeApproval({
		id: U(1),
		kind: 'discount',
		state: 'pending',
		ref: 'QT-0935',
		quotation_id: U(20),
		revision_number: 2,
		customer_name: 'Gupta Medical',
		requester_name: 'Amit Deshmukh',
		value: 800,
		limit: 500,
		reason: 'Matching the distributor rate',
		can_decide: true,
		can_withdraw: false,
		...over
	});
const listOf = <T>(...rows: T[]) =>
	fakePage((i) => rows[i] as T, rows.length, { sort: 'created:asc' });
/** A rep who quotes: the Orders app opens on the orders list, the quotations beside it. */
const QUOTE_PERMS = ['orders.orders.read', 'orders.quotations.read', 'orders.quotations.manage'];
const sentTo = async (suffix: string) =>
	JSON.parse(
		(await listMockCalls()).find((c) => c.method === 'POST' && c.path.endsWith(suffix))!.body
	);

async function open(page: Page, path: string, permissions: string[]) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Approvals: discounts to decide', () => {
	test('the box asks Go for to_decide discounts; Approve answers the request into the page', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/approvals',
				status: 200,
				body: listOf(discountRequest())
			},
			{
				method: 'GET',
				path: `/api/v1/orders/approvals/${U(1)}`,
				status: 200,
				body: discountRequest()
			},
			{
				method: 'POST',
				path: `/api/v1/orders/approvals/${U(1)}/approve`,
				status: 200,
				body: discountRequest({ state: 'approved', can_decide: false, decided_by_name: 'Neha Rao' })
			}
		]);
		await open(page, '/approvals/queue/discounts', [
			'orders.discounts.approve',
			'orders.quotations.read'
		]);
		const list = page.getByTestId('approvals-list');
		await expect(list).toContainText('QT-0935 · Gupta Medical');
		await expect(list).toContainText('Amit Deshmukh: 8% off, limit 5%');
		// read the calls once the list shows Go's answer: the list asks after hydration
		const read = (await listMockCalls()).find((c) => c.path === '/api/v1/orders/approvals');
		expect(read!.query).toContain('box=to_decide');
		expect(read!.query).toContain('kind=discount');
		await list.getByRole('link').first().click();
		await expect(page).toHaveURL(new RegExp(`/approvals/queue/discounts/${U(1)}$`));
		const detail = page.getByTestId('approval-detail');
		await expect(detail).toContainText('Matching the distributor rate');
		await detail.getByRole('button', { name: 'Approve' }).click();
		await page.getByRole('alertdialog').getByRole('button', { name: 'Approve' }).click();
		await expect(page.getByText('Approved', { exact: true }).first()).toBeVisible();
		await expect(detail).toContainText('Approved by Neha Rao');
	});

	test('Reject asks for a reason and sends it', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/approvals',
				status: 200,
				body: listOf(discountRequest())
			},
			{
				method: 'GET',
				path: `/api/v1/orders/approvals/${U(1)}`,
				status: 200,
				body: discountRequest()
			},
			{
				method: 'POST',
				path: `/api/v1/orders/approvals/${U(1)}/reject`,
				status: 200,
				body: discountRequest({
					state: 'rejected',
					can_decide: false,
					decision_reason: 'Margin too thin'
				})
			}
		]);
		await open(page, `/approvals/queue/discounts/${U(1)}`, ['orders.discounts.approve']);
		await page.getByTestId('approval-detail').getByRole('button', { name: 'Reject' }).click();
		await page.getByLabel('Why is it rejected?').fill('Margin too thin');
		await page.getByRole('alertdialog').getByRole('button', { name: 'Reject' }).click();
		// the answer is written into the page (ADR 0074): the decision says why
		await expect(page.getByTestId('approval-detail')).toContainText('Margin too thin');
		expect(await sentTo('/reject')).toEqual({ reason: 'Margin too thin' });
	});
});

test.describe('Approvals: stock changes to decide', () => {
	const change = (over: Record<string, unknown> = {}) =>
		fake(StockChangeDto, {
			id: U(70),
			state: 'pending',
			type: 'write_off',
			quantity: 20,
			requested_by_name: 'Amit Deshmukh',
			requested_by_me: false,
			...over
		});
	const mocks = (decision: { status: number; body: unknown }) => [
		{
			method: 'GET' as const,
			path: '/api/v1/inventory/adjustment-requests',
			status: 200,
			body: { items: [change()], has_more: false }
		},
		{
			method: 'GET' as const,
			path: `/api/v1/inventory/adjustment-requests/${U(70)}`,
			status: 200,
			body: change()
		},
		{
			method: 'POST' as const,
			path: `/api/v1/inventory/adjustment-requests/${U(70)}/approve`,
			...decision
		}
	];
	const openChange = (page: Page) =>
		open(page, `/approvals/queue/stock-changes/${U(70)}`, ['inventory.stock.approve']);

	test('Approve answers the request into the page', async ({ page }) => {
		await registerMocks(
			mocks({ status: 200, body: change({ state: 'approved', decided_by_name: 'Neha Rao' }) })
		);
		await openChange(page);
		const detail = page.getByTestId('stock-change-detail');
		await detail.getByRole('button', { name: 'Approve' }).click();
		await page.getByRole('alertdialog').getByRole('button', { name: 'Approve' }).click();
		await expect(detail).toContainText('Approved by Neha Rao');
	});

	test('a refusal to approve your own request says so', async ({ page }) => {
		await registerMocks(
			mocks({
				status: 403,
				body: { error: 'own_request', message: 'own request' }
			})
		);
		await openChange(page);
		const detail = page.getByTestId('stock-change-detail');
		await detail.getByRole('button', { name: 'Approve' }).click();
		await page.getByRole('alertdialog').getByRole('button', { name: 'Approve' }).click();
		await expect(detail).toContainText('someone else has to decide it');
	});
});

test.describe('Approvals: the quotation above the limit', () => {
	const draft = (approval?: Record<string, unknown>) =>
		fakeQuotation({
			id: U(20),
			tenant_id: TEST_TENANT_ID,
			state: 'draft',
			items: [{ ...item, discount_bps: 800 }],
			discount: { bps: 800, limit_bps: 500, ...(approval ? { approval } : {}) }
		});

	test('says the discount is above the limit and asks for approval with a reason', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/quotations', status: 200, body: listOf(draft()) },
			{ method: 'GET', path: `/api/v1/orders/quotations/${U(20)}`, status: 200, body: draft() },
			{
				method: 'POST',
				path: `/api/v1/orders/quotations/${U(20)}/discount-approvals`,
				status: 201,
				body: { id: U(1) }
			}
		]);
		await open(page, `/orders/quotations/${U(20)}`, QUOTE_PERMS);
		const tray = page.getByTestId('discount-tray');
		await expect(tray).toContainText('8% is above your 5% limit');
		await tray.getByRole('button', { name: 'Ask for approval' }).click();
		await page.getByLabel('Reason').fill('Matching the distributor rate');
		await page.getByRole('button', { name: 'Send for approval' }).click();
		await expect(page.getByText('Sent for approval')).toBeVisible();
		expect(await sentTo('/discount-approvals')).toEqual({
			reason: 'Matching the distributor rate'
		});
	});

	test('a pending request is read-only and opens in the Approvals app', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/quotations', status: 200, body: listOf(draft()) },
			{
				method: 'GET',
				path: `/api/v1/orders/quotations/${U(20)}`,
				status: 200,
				body: draft({ state: 'pending', request_id: U(1) })
			}
		]);
		await open(page, `/orders/quotations/${U(20)}`, QUOTE_PERMS);
		const tray = page.getByTestId('discount-tray');
		await expect(tray).toContainText('Waiting for approval');
		await expect(tray.getByRole('button', { name: 'Ask for approval' })).toHaveCount(0);
		await expect(tray.getByRole('link', { name: 'Open the request' })).toHaveAttribute(
			'href',
			`/approvals/mine/discounts/${U(1)}`
		);
	});
});

test.describe('Approvals: writing off a balance', () => {
	test('pre-fills what Go says is owed and posts the write-off (APR-I9)', async ({ page }) => {
		// Go's receivable: what the order still owes, write-offs and all (the web never re-computes it)
		const order = fakeOrder({
			id: U(30),
			tenant_id: TEST_TENANT_ID,
			state: 'delivered',
			items: [item],
			receivable: {
				billed_paise: 140_000,
				received_paise: 25_000,
				applied_in_paise: 0,
				applied_out_paise: 0,
				credited_paise: 0,
				written_off_paise: 39_200,
				charges_paise: 0,
				outstanding_paise: 75_800
			}
		});
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: listOf(order) },
			{ method: 'GET', path: `/api/v1/orders/orders/${U(30)}`, status: 200, body: order },
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(30)}/payments`,
				status: 200,
				body: { has_more: false, payments: [] }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(30)}/invoice`,
				status: 200,
				body: fakeInvoice({ id: U(31), order_id: U(30), items: [item] })
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(30)}/credit-notes`,
				status: 200,
				body: { has_more: false, credit_notes: [] }
			},
			// an order holds its receipts: none to show here
			{
				method: 'GET',
				path: '/api/v1/orders/receipts',
				status: 200,
				body: { items: [], has_more: false, sort: 'date:desc' }
			},
			{
				method: 'GET',
				path: `/api/v1/orders/orders/${U(30)}/write-offs`,
				status: 200,
				body: { items: [], has_more: false }
			},
			{
				method: 'POST',
				path: `/api/v1/orders/orders/${U(30)}/write-offs`,
				status: 201,
				body: fake(PostWriteOffResponse, { id: U(32), status: 'pending_approval' })
			}
		]);
		await open(page, `/orders/orders/${U(30)}`, [
			'orders.orders.read',
			'orders.payments.read',
			'orders.invoices.read',
			'orders.write_offs.manage'
		]);
		await page.getByRole('button', { name: 'Write off balance…' }).click();
		await page.getByLabel('Reason').fill('Short payment on delivery');
		await page.getByRole('button', { name: 'Write off', exact: true }).click();
		await expect(page.getByText('Write-off sent for approval')).toBeVisible();
		expect(await sentTo('/write-offs')).toEqual({
			amount_paise: 75_800,
			reason: 'Short payment on delivery'
		});
	});
});

test.describe('Approvals: fit', () => {
	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/approvals',
					status: 200,
					body: fakePage((i) => discountRequest({ id: U(i + 1) }), 30, { sort: 'created:asc' })
				},
				{
					method: 'GET',
					path: `/api/v1/orders/approvals/${U(1)}`,
					status: 200,
					body: discountRequest()
				}
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, `/approvals/queue/discounts/${U(1)}`, ['orders.discounts.approve']);
			await screen.expectScreen(page, page.getByTestId('approval-detail'));
		});
	}
});
