import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { SCREEN_SAMPLES } from './helpers/screens';
import {
	fake,
	fakeCheque,
	fakeChequeLegal,
	fakeCustomerAccount,
	fakeCustomerAccountRow,
	fakeCustomerCredits,
	fakeDepositSlip,
	fakeLead,
	fakeOpeningReceivable,
	fakePage,
	fakeReceivable
} from '../support/fake/playwright.ts';
import type { z } from 'zod';
import {
	ChequeAllocationDto,
	CreatedNumberResponse,
	type ChequeDto,
	type ReceivableDto
} from '../../src/lib/api/generated/openapi-zod.ts';
import { answersRead, inboxPage, notice, unreadCount } from './helpers/notification-fixtures';

/**
 * Payments (/payments/{due|to-deposit|post-dated|in-clearing|bounced|cleared}/{id?}): what customers owe, with the due
 * status Go derives on the business date (only overdue is red), and the cheque register with its one next step per state.
 * Every fixture is a Go contract answer.
 *
 *   Due:     oldest due date first, the status filter reaches Go as its own parameter, the row opens its invoice
 *   Opening: a balance owed before LeadKart opens at /payments/due/opening/{id} (from its Due row or its bell alert)
 *            and takes a full receipt on its own route, never a cheque
 *   Cheques: a list per section (Go's `view`), the step each state offers, who may take it
 *   Fit:     no scroll of the screen from 1280 x 768 up; below, every control reachable
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const READ = ['orders.payments.read', 'orders.orders.read', 'crm.leads.read'];
const WRITE = [
	...READ,
	'orders.payments.record',
	'orders.credit.manage',
	'orders.cheques.reconcile'
];

/** Invoice `n`'s receivable row, generated: the test names what it reads. */
const fakeDue = (n: number, status: z.output<typeof ReceivableDto>['status'], over = {}) =>
	fakeReceivable({
		invoice_id: U(n),
		customer_name: `Customer ${n}`,
		customer_lead_id: U(40),
		status,
		days_past_due: status === 'overdue' ? 4 : 0,
		due_on: '2026-12-10',
		outstanding_paise: 50_000,
		in_cheques_paise: 0,
		last_reminded_at: null,
		...over
	});
/** Cheque `n` in `state`, generated: the test names what it reads. */
const fakeChequeAt = (n: number, state: z.output<typeof ChequeDto>['state'], over = {}) =>
	fakeCheque({
		id: U(n),
		drawer_name: `Drawer ${n}`,
		number: String(400_000 + n),
		state,
		days_to_date: -2,
		days_to_stale: 80,
		legal: null,
		returns: [],
		allocations: [],
		...over
	});
const listOf = <T>(...rows: T[]) =>
	fakePage((i) => rows[i] as T, rows.length, { sort: 'created:desc' });

async function open(page: Page, path: string, permissions = WRITE) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	// a customer's record reads the credit it could set against a bill and what was set against it: none unless served first
	await registerMocks([
		{
			method: 'GET',
			path: `/api/v1/orders/customers/${U(40)}/credits`,
			status: 200,
			body: fakeCustomerCredits({ credit_to_apply_paise: 0, credits: [] })
		},
		{
			method: 'GET',
			path: '/api/v1/orders/credit-applications',
			status: 200,
			body: { items: [], has_more: false }
		},
		// the slips list offers its company's bank accounts as a filter
		{
			method: 'GET',
			path: '/api/v1/company/bank-accounts',
			status: 200,
			body: { items: [], has_more: false }
		}
	]);
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

/** The tray under an open invoice reads its customer's credit account. */
const serveAccount = (over = {}) =>
	registerMocks([
		{
			method: 'GET',
			path: `/api/v1/orders/customer-accounts/${U(40)}`,
			status: 200,
			body: account(over)
		}
	]);

test.describe('Payments: Due', () => {
	test.beforeEach(() => serveAccount());

	test('/payments opens the Due list; only the overdue invoice is marked overdue; a row opens its invoice', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(fakeDue(1, 'overdue'), fakeDue(2, 'due_soon'), fakeDue(3, 'not_due'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...fakeDue(1, 'overdue'), reminders: [] }
			}
		]);
		await open(page, '/payments');
		await expect(page).toHaveURL(/\/payments\/due$/);
		const list = page.getByTestId('due-list');
		await expect(list.getByText('Overdue')).toHaveCount(1);
		await expect(list.getByText('Due soon')).toBeVisible();
		await list.getByRole('link').first().click();
		await expect(page).toHaveURL(new RegExp(`/payments/due/${U(1)}$`));
		await expect(page.getByTestId('due-detail')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Record receipt' })).toBeVisible();
	});

	// BFF 5h: the row's outstanding subtracts write-offs, so the breakdown names them beside the credit notes
	test('an invoice breaks its balance down: billed, received, credited and written off', async ({
		page
	}) => {
		const row = fakeDue(1, 'overdue', {
			billed_paise: 120_000,
			received_paise: 40_000,
			credited_paise: 10_000,
			written_off_paise: 20_000,
			outstanding_paise: 50_000
		});
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/receivables', status: 200, body: listOf(row) },
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...row, reminders: [] }
			}
		]);
		await open(page, `/payments/due/${U(1)}`);
		const detail = page.getByTestId('due-detail');
		await expect(detail.getByText('Credited')).toBeVisible();
		await expect(detail.getByText('Written off')).toBeVisible();
		await expect(detail.getByText('₹200.00')).toBeVisible();
	});

	test('the status filter reaches Go as its own parameter', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/receivables', status: 200, body: listOf() }
		]);
		await open(page, '/payments/due?status=overdue');
		await expect(page.getByText('No invoice matches')).toBeVisible();
		const read = (await listMockCalls()).find((c) => c.path === '/api/v1/orders/receivables');
		expect(read!.query).toContain('status=overdue');
	});

	test('a person who may only read has no action on the invoice', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(fakeDue(1, 'overdue'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...fakeDue(1, 'overdue'), reminders: [] }
			}
		]);
		await open(page, `/payments/due/${U(1)}`, READ);
		await expect(page.getByTestId('due-detail')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Record receipt' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Change due date' })).toHaveCount(0);
	});

	test('a reminder is logged with its channel and the invoice is re-read', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(fakeDue(1, 'overdue'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...fakeDue(1, 'overdue'), reminders: [] }
			},
			{
				method: 'POST',
				path: `/api/v1/orders/invoices/${U(1)}/reminders`,
				status: 201,
				body: { id: U(90) }
			}
		]);
		await open(page, `/payments/due/${U(1)}`);
		await page.getByRole('button', { name: 'Log a reminder' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Log reminder' }).click();
		await expect
			.poll(async () =>
				(await listMockCalls()).some(
					(c) => c.method === 'POST' && c.path === `/api/v1/orders/invoices/${U(1)}/reminders`
				)
			)
			.toBe(true);
	});
});

test.describe('Payments: an opening balance (what a customer owed before LeadKart)', () => {
	test.beforeEach(() => serveAccount());

	const OPENING = U(5);
	const opening = fakeOpeningReceivable({
		id: OPENING,
		customer_lead_id: U(40),
		customer_name: 'Customer 5',
		number: 'OB-12',
		status: 'overdue',
		outstanding_paise: 50_000,
		payments: []
	});
	const serveOpening = () =>
		registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(
					fakeDue(1, 'overdue'),
					fakeDue(5, 'overdue', {
						document_kind: 'opening',
						document_id: OPENING,
						invoice_id: null,
						opening_receivable_id: OPENING,
						customer_name: 'Customer 5'
					})
				)
			},
			{
				method: 'GET',
				path: `/api/v1/orders/opening-receivables/${OPENING}`,
				status: 200,
				body: opening
			}
		]);
	const paid = async () =>
		(await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path === '/api/v1/orders/receipts'
		);

	test('its Due row opens its own record, not an invoice', async ({ page }) => {
		await serveOpening();
		await open(page, '/payments/due');
		await page
			.getByTestId('due-list')
			.getByRole('link', { name: /Customer 5/ })
			.click();
		await expect(page).toHaveURL(new RegExp(`/payments/due/opening/${OPENING}$`));
		await expect(page.getByTestId('opening-detail')).toContainText('OB-12');
	});

	test('its alert opens it, and a payment is a receipt set against it, never by cheque', async ({
		page
	}) => {
		await serveOpening();
		await registerMocks([
			unreadCount(1),
			answersRead(1),
			inboxPage([
				notice(1, {
					category: 'invoice_overdue',
					title: 'Opening bill OB-12 is overdue',
					target: { kind: 'opening_receivable', id: OPENING }
				})
			]),
			{
				method: 'POST',
				path: '/api/v1/orders/receipts',
				status: 201,
				body: fake(CreatedNumberResponse, { number: 'RCT-0001' })
			}
		]);
		await open(page, '/payments/due', [...WRITE, 'notifications.inbox.read']);
		await page.getByRole('button', { name: /^Notifications/ }).click();
		await page
			.getByRole('dialog', { name: 'Notifications' })
			.getByRole('link', { name: /Opening bill OB-12 is overdue/ })
			.click();
		await expect(page).toHaveURL(new RegExp(`/payments/due/opening/${OPENING}$`));
		await page
			.getByTestId('opening-detail')
			.getByRole('button', { name: 'Record receipt' })
			.click();
		const dialog = page.getByRole('dialog', { name: 'Record receipt' });
		await expect(dialog.getByLabel('Method').locator('option', { hasText: 'Cheque' })).toHaveCount(
			0
		);
		await dialog.getByRole('button', { name: 'Record receipt' }).click();
		await expect.poll(paid).toBeTruthy();
		// the receipt is set against the opening bill, up to what it owes
		expect(JSON.parse((await paid())!.body)).toMatchObject({
			amount_paise: 50_000,
			applications: [{ target_kind: 'opening', target_id: OPENING, amount_paise: 50_000 }]
		});
		const orderWrites = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path.startsWith('/api/v1/orders/orders/')
		);
		expect(orderWrites).toHaveLength(0);
	});

	// lane OA (BFF 5ab): a bill the Open bills import landed without its number takes one, once
	test('a bill without its number takes one from whoever imports Open bills; the answer is shown', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/receivables', status: 200, body: listOf() },
			{
				method: 'GET',
				path: `/api/v1/orders/opening-receivables/${OPENING}`,
				status: 200,
				body: { ...opening, missing_fields: [{ field: 'bill_number', blocks: [] }] }
			},
			{
				method: 'PATCH',
				path: `/api/v1/orders/opening-receivables/${OPENING}`,
				status: 200,
				body: { ...opening, number: 'INV-77', missing_fields: [] }
			}
		]);
		await open(page, `/payments/due/opening/${OPENING}`, [...WRITE, 'orders.customers.import']);
		const pane = page.getByTestId('opening-detail');
		await expect(pane.getByTestId('missing-fields')).toContainText('bill number');
		await pane.getByRole('button', { name: 'Add bill number' }).click();
		const dialog = page.getByRole('dialog', { name: 'Add bill number' });
		await dialog.getByLabel('Bill number').fill('INV-77');
		await dialog.getByRole('button', { name: 'Add bill number' }).click();
		await expect(pane).toContainText('INV-77');
		await expect(pane.getByTestId('missing-fields')).toHaveCount(0);
		const sent = (await listMockCalls()).find(
			(c) => c.method === 'PATCH' && c.path === `/api/v1/orders/opening-receivables/${OPENING}`
		);
		expect(JSON.parse(sent!.body)).toEqual({ bill_number: 'INV-77' });
	});
});

test.describe('Payments: cheques', () => {
	test('each section asks Go for its own view', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf() }
		]);
		await open(page, '/payments/to-deposit');
		await expect(page.getByText('No cheques here')).toBeVisible();
		expect(
			(await listMockCalls()).find((c) => c.path === '/api/v1/orders/cheques')!.query
		).toContain('view=to_deposit');
	});

	test('an in-hand cheque offers Deposit; a deposited one Mark cleared; nobody without reconcile sees either', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/cheques',
				status: 200,
				body: listOf(fakeChequeAt(1, 'in_hand'), fakeChequeAt(2, 'deposited'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: fakeChequeAt(1, 'in_hand')
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(2)}`,
				status: 200,
				body: fakeChequeAt(2, 'deposited')
			}
		]);
		await open(page, `/payments/to-deposit/${U(1)}`);
		await expect(page.getByTestId('cheque-detail')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Deposit', exact: true })).toBeVisible();
		await page.goto(`/payments/to-deposit/${U(2)}`);
		await expect(page.getByRole('button', { name: 'Mark cleared' })).toBeVisible();
	});

	test('a person who may log but not reconcile sees the cheque and no step', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/cheques',
				status: 200,
				body: listOf(fakeChequeAt(1, 'deposited'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: fakeChequeAt(1, 'deposited')
			}
		]);
		await open(page, `/payments/in-clearing/${U(1)}`, [...READ, 'orders.payments.record']);
		await expect(page.getByTestId('cheque-detail')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mark cleared' })).toHaveCount(0);
	});
});

const account = (over = {}) =>
	fakeCustomerAccount({
		customer_lead_id: U(40),
		customer_name: 'Customer 1',
		terms_days: null,
		effective_terms_days: 30,
		limit_paise: 100_000,
		effective_limit_paise: 100_000,
		hold: 'auto',
		hold_reason: '',
		version: 3,
		exposure_paise: 150_000,
		overdue_paise: 50_000,
		oldest_due_on: '2026-12-01',
		state: 'over_limit',
		...over
	});

test.describe('Payments: Customers (the credit accounts)', () => {
	test('lists who owes, longest overdue first, and a row opens the customer with their credit position', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/customer-accounts',
				status: 200,
				body: listOf(
					fakeCustomerAccountRow({
						customer_lead_id: U(40),
						customer_name: 'Customer 1',
						outstanding_paise: 150_000,
						overdue_paise: 50_000,
						oldest_due_on: '2026-12-01',
						hold: 'auto'
					}),
					fakeCustomerAccountRow({
						customer_lead_id: U(41),
						customer_name: 'Customer 2',
						outstanding_paise: 0,
						overdue_paise: 0,
						oldest_due_on: null,
						hold: 'auto'
					})
				)
			},
			{
				method: 'GET',
				path: `/api/v1/orders/customer-accounts/${U(40)}`,
				status: 200,
				body: account()
			}
		]);
		await open(page, '/payments/customers');
		await expect(page.getByRole('link', { name: 'Customers' })).toBeVisible();
		const list = page.getByTestId('customers-list');
		await expect(list.getByText('Customer 1')).toBeVisible();
		await expect(list.getByText('Overdue', { exact: true })).toHaveCount(1);
		await expect(list.getByText('Nothing owed').first()).toBeVisible();
		await list.getByRole('link').first().click();
		await expect(page).toHaveURL(new RegExp(`/payments/customers/${U(40)}$`));
		const detail = page.getByTestId('customer-detail');
		await expect(detail).toContainText('Over the credit limit');
		// the ways on to what they owe: the lists the app already has, filtered to them
		await expect(detail.getByRole('link', { name: 'Their invoices' })).toHaveAttribute(
			'href',
			`/payments/due?customer_lead_id=${U(40)}`
		);
		await expect(detail.getByRole('link', { name: 'Their cheques' })).toHaveAttribute(
			'href',
			`/payments/to-deposit?customer_lead_id=${U(40)}`
		);
	});

	test('an empty list says no customer owes anything', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/customer-accounts',
				status: 200,
				body: listOf()
			}
		]);
		await open(page, '/payments/customers');
		await expect(page.getByText('No customer owes anything')).toBeVisible();
	});
});

test.describe('Payments: the customer account', () => {
	const serveInvoice = () =>
		registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(fakeDue(1, 'overdue'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...fakeDue(1, 'overdue', { customer_lead_id: U(40) }), reminders: [] }
			}
		]);

	test('shows where the customer stands, in words, beside the invoice', async ({ page }) => {
		await serveInvoice();
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/orders/customer-accounts/${U(40)}`,
				status: 200,
				body: account()
			}
		]);
		await open(page, `/payments/due/${U(1)}`, READ);
		const tray = page.getByTestId('customer-account');
		await expect(tray).toContainText('Over the credit limit');
		await expect(tray).toContainText('Owes ₹1,500.00 of ₹1,000.00');
		await expect(tray.getByRole('button', { name: 'Change credit' })).toHaveCount(0);
	});

	test('a credit manager changes the terms against the version they read, with a reason', async ({
		page
	}) => {
		await serveInvoice();
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/orders/customer-accounts/${U(40)}`,
				status: 200,
				body: account()
			},
			{
				method: 'PUT',
				path: `/api/v1/orders/customer-accounts/${U(40)}`,
				status: 200,
				body: account({ terms_days: 45, state: 'over_limit', version: 4 })
			}
		]);
		await open(page, `/payments/due/${U(1)}`);
		await page.getByRole('button', { name: 'Change credit' }).click();
		const sheet = page.getByRole('dialog');
		await sheet.getByLabel('Credit terms (days)').fill('45');
		await sheet.getByLabel('Reason for this change').fill('agreed on the phone');
		await sheet.getByRole('button', { name: 'Save credit' }).click();
		await expect(page.getByText('Credit account saved')).toBeVisible();
		const put = (await listMockCalls()).find((c) => c.method === 'PUT')!;
		expect(JSON.parse(put.body)).toMatchObject({
			terms_days: 45,
			limit_paise: 100_000,
			hold: 'auto',
			reason: 'agreed on the phone',
			expected_version: 3
		});
	});
});

test.describe('Payments: a bounce after clearance', () => {
	test('a cleared cheque can still be returned; the bounce form takes the customer charge', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/cheques',
				status: 200,
				body: listOf(fakeChequeAt(1, 'cleared', { allocations: [paidBy(71, 40_000)] }))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: fakeChequeAt(1, 'cleared', { allocations: [paidBy(71, 40_000)] })
			},
			{
				method: 'POST',
				path: `/api/v1/orders/cheques/${U(1)}/bounces`,
				status: 200,
				body: fakeChequeAt(1, 'bounced', { allocations: [paidBy(71, 40_000)] })
			}
		]);
		await open(page, `/payments/cleared/${U(1)}`);
		await page.getByRole('button', { name: 'Returned after clearing' }).click();
		const dialog = page.getByRole('dialog');
		await dialog.getByLabel('Charge to the customer').fill('250');
		// the charge is fixed on an order of the cheque: the first invoiced one unless another is named
		await expect(dialog.getByLabel('Order that owes the charge')).toContainText('INV-0071');
		await dialog.getByRole('button', { name: 'Record bounce' }).click();
		await expect(page.getByText('Bounce recorded')).toBeVisible();
		const sent = JSON.parse((await listMockCalls()).find((c) => c.path.endsWith('/bounces'))!.body);
		expect(sent).toMatchObject({ reason: 'insufficient_funds', customer_charge_paise: 25_000 });
		expect(sent.charged_order_id).toBeUndefined();
	});

	test('a bounced cheque is presented again', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/cheques',
				status: 200,
				body: listOf(fakeChequeAt(1, 'bounced', { days_to_stale: 40 }))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: fakeChequeAt(1, 'bounced', { days_to_stale: 40 })
			}
		]);
		await open(page, `/payments/bounced/${U(1)}`);
		await expect(page.getByRole('button', { name: 'Present again' })).toBeVisible();
	});
});

test.describe('Payments: deposit slips', () => {
	const slip = (state: 'draft' | 'deposited' = 'draft') =>
		fakeDepositSlip({
			id: U(60),
			number_display: 'DS-0007',
			bank_label: 'HDFC current (****5678)',
			state,
			deposit_on: state === 'draft' ? null : '2026-12-10',
			cheque_count: 1,
			total_paise: 50_000,
			cheques: [
				{
					cheque_id: U(1),
					number: '400001',
					drawee_bank: 'HDFC Bank',
					drawer_name: 'Drawer 1',
					cheque_date: '2026-12-08',
					state: state === 'draft' ? 'in_hand' : 'deposited',
					amount_paise: 50_000
				}
			]
		});

	test('lists the slips, opens one and deposits it in one step', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/deposit-slips', status: 200, body: listOf(slip()) },
			{ method: 'GET', path: `/api/v1/orders/deposit-slips/${U(60)}`, status: 200, body: slip() },
			{
				method: 'POST',
				path: `/api/v1/orders/deposit-slips/${U(60)}/deposits`,
				status: 200,
				body: slip('deposited')
			}
		]);
		await open(page, '/payments/slips');
		const list = page.getByTestId('slips-list');
		await expect(list).toContainText('DS-0007');
		await expect(list).toContainText('Draft');
		await list.getByRole('link').first().click();
		await expect(page.getByTestId('slip-detail')).toContainText('Drawer 1');
		// Go prints the slip; nobody outside the company gets a link to it
		await expect(page.getByRole('link', { name: 'Print' })).toHaveAttribute(
			'href',
			new RegExp(`^/open/documents/deposit-slip/${U(60)}[?]variant=print&`)
		);
		await expect(page.getByRole('button', { name: 'Share' })).toHaveCount(0);
		await page.getByRole('button', { name: 'Deposit slip' }).click();
		await expect(page.getByText('Slip deposited')).toBeVisible();
	});

	test('a draft is changed: its cheques are ticked, a stale one is never offered, and it is never left empty', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/deposit-slips', status: 200, body: listOf(slip()) },
			{ method: 'GET', path: `/api/v1/orders/deposit-slips/${U(60)}`, status: 200, body: slip() },
			{
				method: 'GET',
				path: '/api/v1/orders/cheques',
				query: { view: 'to_deposit' },
				status: 200,
				body: listOf(
					fakeChequeAt(2, 'in_hand', { amount_paise: 20_000 }),
					fakeChequeAt(3, 'in_hand', { days_to_stale: -4 })
				)
			},
			{
				method: 'PUT',
				path: `/api/v1/orders/deposit-slips/${U(60)}/cheques`,
				status: 200,
				body: slip()
			}
		]);
		await open(page, `/payments/slips/${U(60)}`);
		await page.getByRole('button', { name: 'Change cheques' }).click();
		const sheet = page.getByRole('dialog');
		const list = sheet.getByTestId('slip-cheques');
		await expect(list.getByRole('checkbox', { name: /Drawer 1/ })).toBeChecked();
		await expect(list.getByRole('checkbox', { name: /Drawer 2/ })).not.toBeChecked();
		await expect(list.getByRole('checkbox', { name: /Drawer 3/ })).toHaveCount(0); // stale
		// the last cheque ticked off: an empty slip is refused where it is typed, nothing is sent
		await list.getByRole('checkbox', { name: /Drawer 1/ }).click();
		await sheet.getByRole('button', { name: 'Save cheques' }).click();
		await expect(sheet).toContainText('Tick at least one cheque.');
		expect(
			(await listMockCalls()).filter((c) => c.method === 'PUT' && c.path.endsWith('/cheques'))
		).toHaveLength(0);
		await list.getByRole('checkbox', { name: /Drawer 2/ }).click();
		await sheet.getByRole('button', { name: 'Save cheques' }).click();
		await expect(page.getByText('Slip changed')).toBeVisible();
		const put = (await listMockCalls()).find((c) => c.method === 'PUT')!;
		expect(JSON.parse(put.body)).toEqual({ cheque_ids: [U(2)] });
	});

	test('clearing a slip can leave out the cheques the bank did not pay', async ({ page }) => {
		const deposited = slip('deposited');
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/deposit-slips', status: 200, body: listOf(deposited) },
			{
				method: 'GET',
				path: `/api/v1/orders/deposit-slips/${U(60)}`,
				status: 200,
				body: deposited
			},
			{
				method: 'POST',
				path: `/api/v1/orders/deposit-slips/${U(60)}/clearances`,
				status: 200,
				body: deposited
			}
		]);
		await open(page, `/payments/slips/${U(60)}`);
		await page.getByRole('button', { name: 'Clear cheques' }).click();
		const dialog = page.getByRole('dialog');
		await dialog.getByRole('checkbox', { name: /Drawer 1/ }).click();
		await dialog.getByRole('button', { name: 'Clear cheques' }).click();
		await expect(page.getByText('Cheques cleared')).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/clearances'))!;
		expect(JSON.parse(sent.body)).toEqual({ except_cheque_ids: [U(1)] });
	});

	test('a person without the reconcile permission is not offered a slip action', async ({
		page
	}) => {
		await open(page, '/payments/slips', [...READ, 'orders.payments.record']);
		await expect(page.getByTestId('slips-list')).toContainText('Deposit slips are for accounts');
		await expect(page.getByRole('button', { name: 'Make slip' })).toHaveCount(0);
	});
});

test.describe('Payments: record a cheque', () => {
	test('opens from the list and is allocated oldest first to what the customer owes', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(fakeDue(1, 'overdue'))
			},
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				query: { customer_lead_id: U(40) },
				status: 200,
				body: listOf(
					fakeDue(1, 'overdue', {
						customer_lead_id: U(40),
						order_id: U(71),
						outstanding_paise: 60_000
					}),
					fakeDue(2, 'not_due', {
						customer_lead_id: U(40),
						order_id: U(72),
						outstanding_paise: 50_000
					})
				)
			},
			{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: listOf() },
			// what the customer's other cheques already promise (a token order is not asked twice)
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf() },
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: fakePage(
					(i) =>
						fakeLead({
							id: U(40),
							contact_name: 'Sharma Medicals',
							phone_e164: `+9198765432${10 + i}`
						}),
					1,
					{ sort: 'created:desc' }
				)
			},
			{
				method: 'POST',
				path: '/api/v1/orders/cheques',
				status: 201,
				body: fakeChequeAt(5, 'in_hand')
			}
		]);
		await open(page, '/payments/due');
		await page.getByRole('button', { name: 'Record cheque' }).click();
		const sheet = page.getByRole('dialog');
		await sheet.getByRole('combobox', { name: /Customer/ }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Sha', { delay: 30 });
		await page.getByRole('option', { name: /Sharma Medicals/ }).click();
		await sheet.getByLabel('Cheque number').fill('123456');
		await sheet.getByLabel('Bank').fill('HDFC Bank');
		await sheet.getByLabel('Drawn by').fill('Sharma Medicals');
		await sheet.getByLabel('Amount').first().fill('800');
		await sheet.getByRole('heading', { name: 'Log a cheque' }).click(); // leave the field: its amount is read
		await expect(sheet.getByTestId('allocation-total')).toContainText(
			'₹800.00 of ₹800.00 allocated'
		);
		await expect(sheet.getByLabel(/Invoice .* \(owes ₹600\.00\)/)).toHaveValue('600');
		await sheet.getByRole('spinbutton', { name: /^day/ }).first().click();
		await page.keyboard.type('10122026'); // day, month, year: the segments advance on their own
		await sheet.getByRole('button', { name: 'Log cheque' }).click();
		await expect(page.getByText('Cheque logged')).toBeVisible();
		const sent = JSON.parse(
			(await listMockCalls()).find(
				(c) => c.method === 'POST' && c.path === '/api/v1/orders/cheques'
			)!.body
		);
		expect(sent).toMatchObject({
			customer_lead_id: U(40),
			amount_paise: 80_000,
			allocations: [
				{ order_id: U(71), amount_paise: 60_000 },
				{ order_id: U(72), amount_paise: 20_000 }
			]
		});
	});
});

test.describe('Payments: the cheque hand-off and the allocation lines', () => {
	const owed = (n: number, order: number, outstanding: number, inCheques = 0) =>
		fakeDue(n, 'overdue', {
			customer_lead_id: U(40),
			order_id: U(order),
			outstanding_paise: outstanding,
			in_cheques_paise: inCheques
		});
	const serveCustomer = (...dues: ReturnType<typeof owed>[]) =>
		registerMocks([
			{ method: 'GET', path: '/api/v1/orders/receivables', status: 200, body: listOf(...dues) },
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				query: { customer_lead_id: U(40) },
				status: 200,
				body: listOf(...dues)
			},
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...dues[0], reminders: [] }
			},
			{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: listOf() },
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf() },
			{
				method: 'GET',
				path: `/api/v1/orders/customer-accounts/${U(40)}`,
				status: 200,
				body: account()
			}
		]);

	test('choosing "Cheque" in the payment dialog opens the cheque form for that customer and invoice, never a payment', async ({
		page
	}) => {
		await serveCustomer(owed(1, 71, 60_000), owed(2, 72, 50_000));
		await open(page, `/payments/due/${U(1)}`);
		await page.getByRole('button', { name: 'Record receipt' }).click();
		await page.getByRole('dialog').getByLabel('Method').selectOption('cheque');
		const sheet = page.getByRole('dialog', { name: 'Log a cheque' });
		await expect(sheet).toBeVisible();
		await expect(sheet.getByRole('combobox', { name: /Customer/ })).toContainText('Customer 1');
		await expect(sheet.getByLabel('Amount').first()).toHaveValue('600');
		// the invoice the person came from is offered first and takes the cheque
		await expect(sheet.getByTestId('allocation-total')).toContainText('₹600.00 of ₹600.00');
		expect(
			(await listMockCalls()).filter((c) => c.method === 'POST' && c.path.endsWith('/payments'))
		).toHaveLength(0);
		// the customer, the order and the amount travel in page state: never the name or the amount in the address
		const url = decodeURIComponent(page.url());
		expect(url).not.toContain('Customer');
		expect(url).not.toContain('cheque_');
		expect(url).not.toContain(U(40));
		expect(new URL(page.url()).search).toBe('');
		await sheet.getByRole('button', { name: 'Cancel' }).click();
		await expect(sheet).toBeHidden();
		await expect(page).toHaveURL(new RegExp(`/payments/due/${U(1)}$`));
	});

	test('"Pay by cheque" opens the same form, and what other cheques promise is not asked again', async ({
		page
	}) => {
		await serveCustomer(owed(1, 71, 50_000, 50_000), owed(2, 72, 30_000));
		await open(page, `/payments/due/${U(1)}`);
		await page.getByRole('button', { name: 'Pay by cheque' }).click();
		const sheet = page.getByRole('dialog', { name: 'Log a cheque' });
		await expect(sheet).toBeVisible();
		// invoice 1 is already covered by a cheque in hand: only the second invoice is offered
		await expect(sheet.getByLabel(/Invoice .* \(owes/)).toHaveCount(1);
		await expect(sheet.getByLabel(/Invoice .* \(owes ₹300\.00\)/)).toBeVisible();
		const url = decodeURIComponent(page.url());
		expect(url).not.toContain('Customer');
		expect(url).not.toContain('cheque_');
		expect(new URL(page.url()).search).toBe('');
	});

	test('typing an amount into an allocation line keeps the caret and the line', async ({
		page
	}) => {
		await serveCustomer(owed(1, 71, 60_000), owed(2, 72, 50_000));
		await open(page, `/payments/due/${U(1)}`);
		await page.getByRole('button', { name: 'Pay by cheque' }).click();
		const sheet = page.getByRole('dialog', { name: 'Log a cheque' });
		const line = sheet.getByLabel(/Invoice .* \(owes ₹500\.00\)/);
		await line.click();
		await line.press('Control+a');
		await line.pressSequentially('125', { delay: 40 });
		await expect(line).toBeFocused();
		await expect(line).toHaveValue('125');
		await line.pressSequentially('00', { delay: 40 });
		await expect(line).toHaveValue('12500');
		await expect(line).toBeFocused();
	});
});

const paidBy = (order: number, amount: number) =>
	fake(ChequeAllocationDto, {
		order_id: U(order),
		amount_paise: amount,
		order_number: `SO-00${order}`,
		invoice_number: `INV-00${order}`
	});

/** What the customer owes (the allocation editor and the bounce charge read it): invoices 71 and 72. */
const serveDues = (inCheques71 = 0) =>
	registerMocks([
		{
			method: 'GET',
			path: '/api/v1/orders/receivables',
			query: { customer_lead_id: U(40) },
			status: 200,
			body: listOf(
				fakeDue(1, 'overdue', {
					customer_lead_id: U(40),
					order_id: U(71),
					invoice_number: 'INV-0071',
					outstanding_paise: 60_000,
					in_cheques_paise: inCheques71
				}),
				fakeDue(2, 'not_due', {
					customer_lead_id: U(40),
					order_id: U(72),
					invoice_number: 'INV-0072',
					outstanding_paise: 50_000
				})
			)
		},
		{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: listOf() }
	]);

const putOf = async () =>
	JSON.parse(
		(await listMockCalls()).find((c) => c.method === 'PUT' && c.path.endsWith('/allocations'))!.body
	);

test.describe('Payments: the register after the review', () => {
	test('stale and settled are sections of their own; a settled cheque has its journey finished and no step', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/cheques',
				status: 200,
				body: listOf(fakeChequeAt(1, 'settled'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: fakeChequeAt(1, 'settled', { returns: [], days_to_stale: -4 })
			}
		]);
		await open(page, `/payments/settled/${U(1)}`);
		// the list is read by the page once it hydrates: the recorded call is waited for, not assumed to be there already
		await expect
			.poll(
				async () =>
					(await listMockCalls()).find((c) => c.path === '/api/v1/orders/cheques')?.query ?? ''
			)
			.toContain('view=settled');
		const detail = page.getByTestId('cheque-detail');
		await expect(detail.getByText('Settled', { exact: true }).first()).toBeVisible();
		await expect(
			detail.getByRole('button', { name: /Present again|Mark settled|Deposit/ })
		).toHaveCount(0);
		await page.goto('/payments/stale');
		await expect(page.getByRole('link', { name: 'Stale' })).toBeVisible();
		await expect
			.poll(async () =>
				(await listMockCalls())
					.filter((c) => c.path === '/api/v1/orders/cheques')
					.some((c) => c.query.includes('view=stale'))
			)
			.toBe(true);
	});

	test('a cheque says which order and invoice each line pays, from Go', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf() },
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: fakeChequeAt(1, 'in_hand', {
					amount_paise: 60_000,
					unallocated_paise: 20_000,
					allocations: [paidBy(71, 40_000)]
				})
			}
		]);
		await open(page, `/payments/to-deposit/${U(1)}`);
		const pays = page.getByTestId('cheque-allocations');
		await expect(pays).toContainText('Order SO-0071');
		await expect(pays).toContainText('Invoice INV-0071');
		await expect(pays).toContainText('₹400.00');
	});

	test('"Change what it pays" moves the amount between invoices and sends every line', async ({
		page
	}) => {
		const c = fakeChequeAt(1, 'in_hand', {
			customer_lead_id: U(40),
			amount_paise: 60_000,
			unallocated_paise: 20_000,
			allocations: [paidBy(71, 40_000)]
		});
		await serveDues(40_000);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf(c) },
			{ method: 'GET', path: `/api/v1/orders/cheques/${U(1)}`, status: 200, body: c },
			{ method: 'PUT', path: `/api/v1/orders/cheques/${U(1)}/allocations`, status: 200, body: c }
		]);
		await open(page, `/payments/to-deposit/${U(1)}`);
		await page.getByRole('button', { name: 'Change what it pays' }).click();
		const sheet = page.getByRole('dialog', { name: 'Change what it pays' });
		// its own promise is owed again: invoice 71 owes its whole 600, and shows the 400 the cheque has on it
		await expect(sheet.getByLabel(/INV-0071 \(owes ₹600\.00\)/)).toHaveValue('400');
		await sheet.getByLabel(/INV-0072 \(owes ₹500\.00\)/).fill('200');
		await sheet.getByRole('button', { name: 'Save' }).click();
		await expect(page.getByText('Allocation saved')).toBeVisible();
		expect(await putOf()).toEqual({
			allocations: [
				{ order_id: U(71), amount_paise: 40_000 },
				{ order_id: U(72), amount_paise: 20_000 }
			]
		});
	});

	test('after clearance only the rest can be allocated: what was paid is shown and sent unchanged', async ({
		page
	}) => {
		const c = fakeChequeAt(1, 'cleared', {
			customer_lead_id: U(40),
			amount_paise: 60_000,
			unallocated_paise: 20_000,
			allocations: [paidBy(71, 40_000)]
		});
		await serveDues();
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf(c) },
			{ method: 'GET', path: `/api/v1/orders/cheques/${U(1)}`, status: 200, body: c },
			{ method: 'PUT', path: `/api/v1/orders/cheques/${U(1)}/allocations`, status: 200, body: c }
		]);
		await open(page, `/payments/cleared/${U(1)}`);
		await page.getByRole('button', { name: 'Allocate the rest' }).click();
		const sheet = page.getByRole('dialog', { name: 'Change what it pays' });
		await expect(sheet.getByTestId('allocations-paid')).toContainText('Invoice INV-0071: ₹400.00');
		// the paid invoice is not offered again; the rest goes first to the other one
		await expect(sheet.getByLabel(/INV-0071 \(owes/)).toHaveCount(0);
		await expect(sheet.getByLabel(/INV-0072 \(owes ₹500\.00\)/)).toHaveValue('200');
		await sheet.getByRole('button', { name: 'Save' }).click();
		await expect(page.getByText('Allocation saved')).toBeVisible();
		expect(await putOf()).toEqual({
			allocations: [
				{ order_id: U(71), amount_paise: 40_000 },
				{ order_id: U(72), amount_paise: 20_000 }
			]
		});
	});

	test('a post-dated set is logged in one request: numbered on, one a month', async ({ page }) => {
		await serveDues();
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf() },
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(fakeDue(1, 'overdue'))
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: fakePage(
					() =>
						fakeLead({ id: U(40), contact_name: 'Sharma Medicals', phone_e164: '+919876543210' }),
					1,
					{ sort: 'created:desc' }
				)
			},
			{
				method: 'POST',
				path: '/api/v1/orders/cheque-series',
				status: 201,
				body: { ids: [U(1), U(2), U(3)] }
			}
		]);
		await open(page, '/payments/due');
		await page.getByRole('button', { name: 'Record cheque' }).click();
		const sheet = page.getByRole('dialog');
		await sheet.getByRole('combobox', { name: /Customer/ }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Sha', { delay: 30 });
		await page.getByRole('option', { name: /Sharma Medicals/ }).click();
		await sheet.getByLabel('Cheque number').fill('000123');
		await sheet.getByLabel('Bank').fill('HDFC Bank');
		await sheet.getByLabel('Drawn by').fill('Sharma Medicals');
		await sheet.getByLabel('Amount').first().fill('500');
		await sheet.getByRole('spinbutton', { name: /^day/ }).first().click();
		await page.keyboard.type('10122026');
		await sheet.getByLabel('Cheques in the set').fill('3');
		await sheet.getByRole('heading', { name: 'Log a cheque' }).click(); // leave the field: its number is read
		await expect(sheet.getByTestId('series-cheque')).toHaveCount(3);
		await expect(sheet.getByTestId('series-cheque').nth(1)).toContainText('000124');
		await expect(sheet.getByTestId('allocations')).toHaveCount(0);
		await sheet.getByRole('button', { name: 'Log cheque' }).click();
		await expect(page.getByText('Cheques logged')).toBeVisible();
		const calls = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path.startsWith('/api/v1/orders/')
		);
		// one request for the whole set, never one per cheque
		expect(calls.map((c) => c.path)).toEqual(['/api/v1/orders/cheque-series']);
		expect(JSON.parse(calls[0].body)).toMatchObject({
			customer_lead_id: U(40),
			drawer_name: 'Sharma Medicals',
			cheques: [
				{ number: '000123', cheque_date: '2026-12-10', amount_paise: 50_000 },
				{ number: '000124', cheque_date: '2027-01-10', amount_paise: 50_000 },
				{ number: '000125', cheque_date: '2027-02-10', amount_paise: 50_000 }
			]
		});
	});

	test('a bounce charge on a cheque that pays no order names an order, or the form says so on the field', async ({
		page
	}) => {
		const c = fakeChequeAt(1, 'deposited', { customer_lead_id: U(40), allocations: [] });
		await serveDues();
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf(c) },
			{ method: 'GET', path: `/api/v1/orders/cheques/${U(1)}`, status: 200, body: c },
			{
				method: 'POST',
				path: `/api/v1/orders/cheques/${U(1)}/bounces`,
				status: 200,
				body: fakeChequeAt(1, 'bounced', { customer_lead_id: U(40) })
			},
			// registered after the success: the refusal answers the first press only
			{
				method: 'POST',
				path: `/api/v1/orders/cheques/${U(1)}/bounces`,
				status: 422,
				body: { error: 'bounce_charge_needs_order' },
				times: 1
			}
		]);
		await open(page, `/payments/in-clearing/${U(1)}`);
		await page.getByRole('button', { name: 'Bounced', exact: true }).click();
		const dialog = page.getByRole('dialog');
		await dialog.getByRole('button', { name: 'Record bounce' }).click();
		await expect(dialog.getByText('Pick the order that owes the bounce charge')).toBeVisible();
		await dialog
			.getByLabel('Order that owes the charge')
			.selectOption({ label: 'Invoice INV-0072' });
		await dialog.getByRole('button', { name: 'Record bounce' }).click();
		await expect(page.getByText('Bounce recorded')).toBeVisible();
		const presses = (await listMockCalls()).filter((c) => c.path.endsWith('/bounces'));
		expect(presses.map((p) => JSON.parse(p.body).charged_order_id)).toEqual([undefined, U(72)]);
	});

	test('the Section 138 complaint is recorded once the window is open; a date after today is said on its field', async ({
		page
	}) => {
		const c = fakeChequeAt(1, 'bounced', {
			legal: fakeChequeLegal({
				stage: 'complaint_window',
				next_deadline_of: 'complaint',
				days_left: 20
			})
		});
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf(c) },
			{ method: 'GET', path: `/api/v1/orders/cheques/${U(1)}`, status: 200, body: c },
			{
				method: 'POST',
				path: `/api/v1/orders/cheques/${U(1)}/complaints`,
				status: 200,
				body: fakeChequeAt(1, 'bounced', {
					legal: fakeChequeLegal({
						stage: 'complaint_filed',
						next_deadline_of: '',
						days_left: null
					})
				})
			},
			{
				method: 'POST',
				path: `/api/v1/orders/cheques/${U(1)}/complaints`,
				status: 422,
				body: { error: 'invalid_date' },
				times: 1
			}
		]);
		await open(page, `/payments/bounced/${U(1)}`);
		await page.getByRole('button', { name: 'Record complaint' }).click();
		const dialog = page.getByRole('dialog');
		await dialog.getByRole('button', { name: 'Record complaint' }).click();
		await expect(dialog.getByText('That date is not allowed')).toBeVisible();
		await dialog.getByRole('button', { name: 'Record complaint' }).click();
		await expect(page.getByText('Complaint recorded')).toBeVisible();
		expect((await listMockCalls()).filter((p) => p.path.endsWith('/complaints')).length).toBe(2);
	});

	test('a cheque on a draft slip cannot be deposited alone, and the toast names the slip', async ({
		page
	}) => {
		const c = fakeChequeAt(1, 'in_hand');
		await registerMocks([
			{ method: 'GET', path: '/api/v1/orders/cheques', status: 200, body: listOf(c) },
			{ method: 'GET', path: `/api/v1/orders/cheques/${U(1)}`, status: 200, body: c },
			{
				method: 'POST',
				path: `/api/v1/orders/cheques/${U(1)}/deposits`,
				status: 409,
				body: { error: 'cheque_on_open_slip', slip_number: 'DS-0007' }
			}
		]);
		await open(page, `/payments/to-deposit/${U(1)}`);
		await page.getByRole('button', { name: 'Deposit', exact: true }).click();
		await expect(page.getByText(/deposit slip DS-0007/)).toBeVisible();
	});
});

test.describe('Payments: fit', () => {
	test.beforeEach(() => serveAccount());
	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/receivables',
					status: 200,
					body: fakePage((i) => fakeDue(i + 1, i % 3 === 0 ? 'overdue' : 'not_due'), 30, {
						sort: 'due:asc'
					})
				},
				{
					method: 'GET',
					path: `/api/v1/orders/receivables/${U(1)}`,
					status: 200,
					body: { ...fakeDue(1, 'overdue'), reminders: [] }
				}
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, `/payments/due/${U(1)}`);
			await screen.expectScreen(page, page.getByTestId('due-detail'));
		});

		test(`${screen.name}, a deposit slip with its cheques: ${screen.promise}`, async ({ page }) => {
			const slip = fakeDepositSlip({
				id: U(60),
				state: 'draft',
				deposit_on: null,
				cheque_count: 3,
				cheques: [1, 2, 3].map((n) => ({
					cheque_id: U(n),
					number: String(400_000 + n),
					drawee_bank: 'HDFC Bank',
					drawer_name: `Drawer ${n}`,
					cheque_date: '2026-12-08',
					state: 'in_hand' as const,
					amount_paise: 50_000
				}))
			});
			await registerMocks([
				{ method: 'GET', path: '/api/v1/orders/deposit-slips', status: 200, body: listOf(slip) },
				{ method: 'GET', path: `/api/v1/orders/deposit-slips/${U(60)}`, status: 200, body: slip }
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, `/payments/slips/${U(60)}`);
			await screen.expectScreen(page, page.getByTestId('slip-detail'));
		});
	}
});
