import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMock, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { TEST_TENANT_ID } from './helpers/fake-jwt';
import {
	fakeCancellation,
	fakeChequeInHand,
	fakeEffectDismissal,
	fakeHeldMoney,
	fakeOrder,
	fakeOrderLine,
	fakeReceipt
} from '../support/fake/playwright.ts';

/**
 * What an order and a receipt do about money that moves by event, against the mock Go API: Try again on a step that
 * stalled (a 409 `not_pending` means it is done), Dismiss a failed step with a reason, and the two cancel dialogs built
 * from what Go offers (`held_money`, `receipt.cancel`). Every fixture is a Go contract answer.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000008${String(n).padStart(2, '0')}`;
const ORDER = U(1);
const RECEIPT = U(2);
const LEAD = U(3);
const O = '/api/v1/orders';
const PERMS = [
	'orders.orders.read',
	'orders.orders.manage',
	'orders.payments.read',
	'orders.payments.record',
	'orders.invoices.read',
	'crm.leads.read'
];
const line = fakeOrderLine(
	{
		product_id: U(50),
		quantity: 10,
		unit_sale_paise: 12_500,
		list_rate_paise: 12_500,
		discount_bps: 0,
		rate_overridden: false,
		gst_rate_bps: 1800
	},
	{ seed: 'ac4-actions.spec: the one line' }
);
const order = (over: Record<string, unknown> = {}) =>
	fakeOrder({
		id: ORDER,
		tenant_id: TEST_TENANT_ID,
		customer_lead_id: LEAD,
		state: 'confirmed',
		items: [line],
		token: undefined,
		stalled_receipts: undefined,
		receipt_effects: undefined,
		cancellation: undefined,
		stock_release: undefined,
		held_money: undefined,
		...over
	} as never);
const receipt = (over: Record<string, unknown> = {}) =>
	fakeReceipt({
		id: RECEIPT,
		number: 'RCT-0007',
		customer_lead_id: LEAD,
		customer_name: 'Sharma Medicos',
		order_id: ORDER,
		amount_paise: 50_000,
		on_account_paise: 0,
		refunded_paise: 0,
		earmark: 'held',
		stalled: false,
		cancelled_at: undefined,
		cancelled_by_membership_id: undefined,
		cancelled_by_support: false,
		cancel_reason: undefined,
		order_effect: null,
		refunds: [],
		cancel: { order_choices: [] },
		...over
	} as never);
const empty = { items: [], has_more: false };

async function open(page: Page, path: string) {
	await signInAsTier(page, { tier: 'tenant-user', permissions: PERMS });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}
const orderReads = (o: unknown) => [
	{
		method: 'GET' as const,
		path: `${O}/orders`,
		status: 200,
		body: { ...empty, sort: 'created:desc' }
	},
	{ method: 'GET' as const, path: `${O}/orders/${ORDER}`, status: 200, body: o },
	{
		method: 'GET' as const,
		path: `${O}/orders/${ORDER}/payments`,
		status: 200,
		body: { has_more: false, payments: [] }
	},
	{
		method: 'GET' as const,
		path: `${O}/receipts`,
		status: 200,
		body: { ...empty, sort: 'date:desc' }
	}
];
const receiptReads = (r: unknown) => [
	{
		method: 'GET' as const,
		path: `${O}/receipts`,
		status: 200,
		body: { ...empty, sort: 'date:desc' }
	},
	{ method: 'GET' as const, path: `${O}/receipts/${RECEIPT}`, status: 200, body: r },
	{ method: 'GET' as const, path: `${O}/credit-applications`, status: 200, body: empty }
];
const posts = async (suffix: string) =>
	(await listMockCalls()).filter((c) => c.method === 'POST' && c.path.endsWith(suffix));

test.describe('Try again', () => {
	test('a stalled cancellation is sent again under one command id, and the answer is the order', async ({
		page
	}) => {
		const stalled = order({
			state: 'cancelled',
			cancellation: fakeCancellation({
				money: 'none',
				settlement: 'pending',
				kept_paise: 0,
				refunded_paise: 0,
				stalled: true
			})
		});
		await registerMocks([
			...orderReads(stalled),
			{
				method: 'POST',
				path: `${O}/orders/${ORDER}/cancellations/retry`,
				status: 200,
				body: order({
					state: 'cancelled',
					cancellation: fakeCancellation({
						money: 'none',
						settlement: 'settled',
						kept_paise: 0,
						refunded_paise: 0,
						stalled: false
					})
				})
			}
		]);
		await open(page, `/orders/orders/${ORDER}`);
		const pane = page.getByTestId('order-detail');
		await expect(pane.getByTestId('order-progress')).toBeVisible();
		await pane.getByRole('button', { name: 'Try again' }).click();
		await expect.poll(async () => (await posts('/cancellations/retry')).length).toBe(1);
		expect((await posts('/cancellations/retry'))[0]!['x-command-id']).toMatch(/^[0-9a-f-]{36}$/);
		await expect(pane.getByTestId('order-progress')).toBeHidden();
	});

	test('a 409 not_pending means it already landed: the order is read again and nothing is said as an error', async ({
		page
	}) => {
		const stalled = order({
			state: 'cancelled',
			stock_release: { requested_at: '2026-12-10T10:00:00Z', stalled: true }
		});
		await registerMocks([
			...orderReads(stalled),
			{
				method: 'POST',
				path: `${O}/orders/${ORDER}/stock-releases/retry`,
				status: 409,
				body: { error: 'not_pending', message: 'nothing is pending' }
			}
		]);
		await open(page, `/orders/orders/${ORDER}`);
		const pane = page.getByTestId('order-detail');
		await expect(pane.getByTestId('order-progress')).toBeVisible();
		// the step is done by the time it is read again
		await registerMock({
			method: 'GET',
			path: `${O}/orders/${ORDER}`,
			status: 200,
			body: order({ state: 'cancelled' }),
			times: 1
		});
		await pane.getByRole('button', { name: 'Try again' }).click();
		await expect.poll(async () => (await posts('/stock-releases/retry')).length).toBe(1);
		await expect(pane.getByTestId('order-error')).toHaveCount(0);
		await expect(page.getByRole('status').filter({ hasText: /could not|failed/i })).toHaveCount(0);
	});

	test('a stalled token receipt and a stalled cancel effect each have their own retry', async ({
		page
	}) => {
		await registerMocks([
			...receiptReads(receipt({ earmark: 'pending', stalled: true })),
			{ method: 'POST', path: `${O}/receipts/${RECEIPT}/retry`, status: 200, body: receipt() }
		]);
		await open(page, `/payments/receipts/${RECEIPT}`);
		const pane = page.getByTestId('receipt-detail');
		await expect(pane.getByTestId('receipt-progress')).toBeVisible();
		await pane.getByRole('button', { name: 'Try again' }).click();
		await expect.poll(async () => (await posts(`/receipts/${RECEIPT}/retry`)).length).toBe(1);
		expect((await posts('/retry'))[0]!['x-command-id']).toMatch(/^[0-9a-f-]{36}$/);
	});

	test('a stalled order effect of a cancelled receipt is sent again; 409 not_pending is done', async ({
		page
	}) => {
		const cancelled = receipt({
			cancelled_at: '2026-12-10T10:00:00Z',
			cancel_reason: 'Wrong customer',
			earmark: 'released',
			stalled: true,
			order_effect: { status: 'pending' }
		});
		await registerMocks([
			...receiptReads(cancelled),
			{
				method: 'POST',
				path: `${O}/receipts/${RECEIPT}/cancellations/retry`,
				status: 409,
				body: { error: 'not_pending', message: 'nothing is pending' }
			}
		]);
		await open(page, `/payments/receipts/${RECEIPT}`);
		const pane = page.getByTestId('receipt-detail');
		await expect(pane.getByTestId('receipt-effect-progress')).toBeVisible();
		await pane.getByRole('button', { name: 'Try again' }).click();
		await expect.poll(async () => (await posts('/cancellations/retry')).length).toBe(1);
		await expect(pane.getByTestId('receipt-error')).toHaveCount(0);
	});
});

test.describe('Dismiss a failed step', () => {
	const failed = () =>
		receipt({
			cancelled_at: '2026-12-10T10:00:00Z',
			cancel_reason: 'Wrong customer',
			earmark: 'released',
			order_effect: { status: 'failed', reason: 'order_moved_on', order_state: 'packed' }
		});

	test('a reason shorter than Go takes is not sent; a good one is, and the dismissal is shown', async ({
		page
	}) => {
		await registerMocks([
			...receiptReads(failed()),
			{
				method: 'POST',
				path: `${O}/receipts/${RECEIPT}/effect-dismissals`,
				status: 200,
				body: failed()
			}
		]);
		await open(page, `/payments/receipts/${RECEIPT}`);
		const pane = page.getByTestId('receipt-detail');
		await expect(pane.getByText('The order did not change: it had moved on.')).toBeVisible();
		await pane.getByRole('button', { name: 'Dismiss' }).click();
		const dialog = page.getByRole('dialog', { name: 'Dismiss this step' });
		await dialog.getByLabel(/Why is it dismissed/).fill('too short');
		await dialog.getByRole('button', { name: 'Dismiss' }).click();
		await expect(dialog.getByText('This is too short.')).toBeVisible();
		expect(await posts('/effect-dismissals')).toHaveLength(0);

		const dismissed = receipt({
			cancelled_at: '2026-12-10T10:00:00Z',
			earmark: 'released',
			order_effect: {
				status: 'failed',
				reason: 'order_moved_on',
				order_state: 'packed',
				dismissal: fakeEffectDismissal({
					dismissed_at: '2026-12-11T09:00:00Z',
					reason: 'The customer was told by phone',
					dismissed_by_support: true
				})
			}
		});
		await registerMock({
			method: 'GET',
			path: `${O}/receipts/${RECEIPT}`,
			status: 200,
			body: dismissed
		});
		await dialog.getByLabel(/Why is it dismissed/).fill('The customer was told by phone');
		await dialog.getByRole('button', { name: 'Dismiss' }).click();
		await expect.poll(async () => (await posts('/effect-dismissals')).length).toBe(1);
		expect(JSON.parse((await posts('/effect-dismissals'))[0]!.body)).toEqual({
			reason: 'The customer was told by phone'
		});
		await expect(pane.getByTestId('receipt-effect-dismissal')).toContainText(
			'LeadKart support: The customer was told by phone'
		);
		await expect(pane.getByRole('button', { name: 'Dismiss' })).toHaveCount(0);
	});

	test('Go’s 422 on the reason is said on the field', async ({ page }) => {
		await registerMocks([
			...receiptReads(failed()),
			{
				method: 'POST',
				path: `${O}/receipts/${RECEIPT}/effect-dismissals`,
				status: 422,
				body: {
					error: 'validation_failed',
					message: 'invalid',
					errors: { reason: ['invalid'] }
				}
			}
		]);
		await open(page, `/payments/receipts/${RECEIPT}`);
		const pane = page.getByTestId('receipt-detail');
		await pane.getByRole('button', { name: 'Dismiss' }).click();
		const dialog = page.getByRole('dialog', { name: 'Dismiss this step' });
		await dialog.getByLabel(/Why is it dismissed/).fill('Long enough for the client');
		await dialog.getByRole('button', { name: 'Dismiss' }).click();
		await expect(dialog.getByText('Check this value.')).toBeVisible();
	});
});

test.describe('cancel an order', () => {
	const held = (over: Record<string, unknown> = {}) =>
		fakeHeldMoney({
			amount_paise: 50_000,
			receipts: [{ id: RECEIPT, number: 'RCT-0007', amount_paise: 50_000 }],
			choices: ['keep_as_advance', 'refund'],
			...over
		});

	test('asks only what Go offers, sends the refund with its day, and nothing is preselected', async ({
		page
	}) => {
		await registerMocks([
			...orderReads(order({ held_money: held() })),
			{
				method: 'POST',
				path: `${O}/orders/${ORDER}/cancel`,
				status: 200,
				body: order({ state: 'cancelled' })
			}
		]);
		await open(page, `/orders/orders/${ORDER}`);
		await page.getByTestId('order-detail').getByRole('button', { name: 'Cancel order' }).click();
		const dialog = page.getByRole('dialog', { name: 'Cancel this order' });
		await expect(dialog.getByText('₹500.00 has come in for this order')).toBeVisible();
		await expect(dialog.getByRole('radio', { checked: true })).toHaveCount(0);
		await dialog.getByLabel(/Why is it cancelled/).fill('Customer withdrew');
		await dialog.getByRole('button', { name: 'Cancel order' }).click();
		await expect(dialog.getByText('Choose what happens to the money.')).toBeVisible();
		expect(await posts('/cancel')).toHaveLength(0);

		await dialog.getByRole('radio', { name: 'Refund it now' }).click();
		await dialog.getByRole('button', { name: 'Cancel order' }).click();
		await expect.poll(async () => (await posts('/cancel')).length).toBe(1);
		const sent = JSON.parse((await posts('/cancel'))[0]!.body);
		expect(sent).toMatchObject({ reason: 'Customer withdrew', money: 'refund' });
		expect(sent.refund).toMatchObject({ method: 'neft' });
		expect(sent.refund.refunded_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect((await posts('/cancel'))[0]!['x-command-id']).toMatch(/^[0-9a-f-]{36}$/);
	});

	test('cheques in hand say so, and the cheques Go lists open in the register', async ({
		page
	}) => {
		await registerMocks([
			...orderReads(order({ held_money: held({ choices: [], blocked_by: 'cheques_in_hand' }) })),
			{
				method: 'POST',
				path: `${O}/orders/${ORDER}/cancel`,
				status: 409,
				body: {
					error: 'order_has_cheques_in_hand',
					message: 'cheques',
					cheques: [
						fakeChequeInHand({
							id: U(9),
							number: '004512',
							amount_paise: 25_000,
							status: 'in_hand'
						})
					]
				}
			}
		]);
		await open(page, `/orders/orders/${ORDER}`);
		await page.getByTestId('order-detail').getByRole('button', { name: 'Cancel order' }).click();
		const dialog = page.getByRole('dialog', { name: 'Cancel this order' });
		await expect(dialog.getByTestId('money-choice-note')).toBeVisible();
		await dialog.getByLabel(/Why is it cancelled/).fill('Customer withdrew');
		await dialog.getByRole('button', { name: 'Cancel order' }).click();
		await expect(dialog.getByTestId('cancel-cheques')).toContainText('Cheque 004512');
	});
});

test.describe('cancel a receipt', () => {
	test('asks what its order does from Go’s choices; cancelling the order asks about its other money', async ({
		page
	}) => {
		const cancel = {
			order_choices: ['back_to_quotation', 'cancel_order'],
			money: fakeHeldMoney({
				amount_paise: 20_000,
				receipts: [{ id: U(8), number: 'RCT-0008', amount_paise: 20_000 }],
				choices: ['keep_as_advance', 'refund']
			})
		};
		await registerMocks([
			...receiptReads(receipt({ cancel })),
			{
				method: 'POST',
				path: `${O}/receipts/${RECEIPT}/cancellations`,
				status: 200,
				body: receipt({ cancelled_at: '2026-12-10T10:00:00Z', earmark: 'released' })
			}
		]);
		await open(page, `/payments/receipts/${RECEIPT}`);
		await page
			.getByTestId('receipt-detail')
			.getByRole('button', { name: 'Cancel receipt' })
			.click();
		const dialog = page.getByRole('dialog', { name: 'Cancel RCT-0007' });
		await expect(
			dialog.getByRole('radio', { name: 'Keep the order without an advance' })
		).toHaveCount(0);
		await dialog.getByLabel(/Why is it cancelled/).fill('Wrong customer');
		await dialog.getByRole('button', { name: 'Cancel receipt' }).click();
		await expect(dialog.getByText('Choose what happens to the order.')).toBeVisible();

		await dialog.getByRole('radio', { name: 'Cancel the order too' }).click();
		await expect(dialog.getByText('₹200.00 more is on the order')).toBeVisible();
		await dialog.getByRole('radio', { name: 'Keep it as an advance for the customer' }).click();
		await dialog.getByRole('button', { name: 'Cancel receipt' }).click();
		await expect.poll(async () => (await posts('/cancellations')).length).toBe(1);
		expect(JSON.parse((await posts('/cancellations'))[0]!.body)).toEqual({
			reason: 'Wrong customer',
			order: 'cancel_order',
			money: 'keep_as_advance'
		});
	});

	for (const [refusal, words] of [
		['receipt_token_pending', 'still taking this money'],
		['receipt_refunded', 'Undo the refund first'],
		['order_transfer_not_returned', 'refunded, not cancelled'],
		['order_settling', 'still being settled']
	] as const) {
		test(`${refusal}: the button is disabled and Go's reason is shown`, async ({ page }) => {
			await registerMocks(receiptReads(receipt({ cancel: { refusal, order_choices: [] } })));
			await open(page, `/payments/receipts/${RECEIPT}`);
			const pane = page.getByTestId('receipt-detail');
			await expect(pane.getByRole('button', { name: 'Cancel receipt' })).toBeDisabled();
			await expect(pane.getByTestId('receipt-cancel-refusal')).toContainText(words);
		});
	}
});
