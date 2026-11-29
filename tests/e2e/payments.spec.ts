import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { expectScreenFits, FIT_SCREENS } from './helpers/screens';
import {
	fakeCheque,
	fakeCustomerAccount,
	fakeDepositSlip,
	fakeLead,
	fakePage,
	fakeReceivable
} from '../support/fake/playwright.ts';
import type { z } from 'zod';
import type { ChequeDto, ReceivableDto } from '../../src/lib/api/generated/openapi-zod.ts';

/**
 * Payments (/payments/{due|to-deposit|post-dated|in-clearing|bounced|cleared}/{id?}): what customers owe, with the due
 * status Go derives on the business date (only overdue is red), and the cheque register with its one next step per state.
 * Every fixture is a Go contract answer.
 *
 *   Due:     oldest due date first, the status filter reaches Go as its own parameter, the row opens its invoice
 *   Cheques: a list per section (Go's `view`), the step each state offers, who may take it
 *   Fit:     no scroll of the screen from 1280 x 585 up
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const READ = ['orders.payments.read', 'orders.orders.read', 'crm.leads.read'];
const WRITE = [
	...READ,
	'orders.payments.record',
	'orders.credit.manage',
	'orders.cheques.reconcile'
];

const due = (n: number, status: z.output<typeof ReceivableDto>['status'], over = {}) =>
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
const cheque = (n: number, state: z.output<typeof ChequeDto>['state'], over = {}) =>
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
const listOf = <T>(...rows: T[]) => fakePage((i) => rows[i] as T, rows.length);

async function open(page: Page, path: string, permissions = WRITE) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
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
				body: listOf(due(1, 'overdue'), due(2, 'due_soon'), due(3, 'not_due'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...due(1, 'overdue'), reminders: [] }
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
		await expect(page.getByRole('button', { name: 'Record payment' })).toBeVisible();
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
				body: listOf(due(1, 'overdue'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...due(1, 'overdue'), reminders: [] }
			}
		]);
		await open(page, `/payments/due/${U(1)}`, READ);
		await expect(page.getByTestId('due-detail')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Change due date' })).toHaveCount(0);
	});

	test('a reminder is logged with its channel and the invoice is re-read', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(due(1, 'overdue'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...due(1, 'overdue'), reminders: [] }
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
				body: listOf(cheque(1, 'in_hand'), cheque(2, 'deposited'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: cheque(1, 'in_hand')
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(2)}`,
				status: 200,
				body: cheque(2, 'deposited')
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
				body: listOf(cheque(1, 'deposited'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: cheque(1, 'deposited')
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

test.describe('Payments: the customer account', () => {
	const serveInvoice = () =>
		registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				status: 200,
				body: listOf(due(1, 'overdue'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/receivables/${U(1)}`,
				status: 200,
				body: { ...due(1, 'overdue', { customer_lead_id: U(40) }), reminders: [] }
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
				body: listOf(cheque(1, 'cleared'))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: cheque(1, 'cleared')
			},
			{
				method: 'POST',
				path: `/api/v1/orders/cheques/${U(1)}/bounces`,
				status: 200,
				body: cheque(1, 'bounced')
			}
		]);
		await open(page, `/payments/cleared/${U(1)}`);
		await page.getByRole('button', { name: 'Returned after clearing' }).click();
		const dialog = page.getByRole('dialog');
		await dialog.getByLabel('Charge to the customer').fill('250');
		await dialog.getByRole('button', { name: 'Record bounce' }).click();
		await expect(page.getByText('Bounce recorded')).toBeVisible();
		const sent = JSON.parse((await listMockCalls()).find((c) => c.path.endsWith('/bounces'))!.body);
		expect(sent).toMatchObject({ reason: 'insufficient_funds', customer_charge_paise: 25_000 });
	});

	test('a bounced cheque is presented again', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/cheques',
				status: 200,
				body: listOf(cheque(1, 'bounced', { days_to_stale: 40 }))
			},
			{
				method: 'GET',
				path: `/api/v1/orders/cheques/${U(1)}`,
				status: 200,
				body: cheque(1, 'bounced', { days_to_stale: 40 })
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
					cheque(2, 'in_hand', { amount_paise: 20_000 }),
					cheque(3, 'in_hand', { days_to_stale: -4 })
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
		await dialog.getByRole('checkbox', { name: /Drawer 1 was not paid/ }).click();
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
				body: listOf(due(1, 'overdue'))
			},
			{
				method: 'GET',
				path: '/api/v1/orders/receivables',
				query: { customer_lead_id: U(40) },
				status: 200,
				body: listOf(
					due(1, 'overdue', {
						customer_lead_id: U(40),
						order_id: U(71),
						outstanding_paise: 60_000
					}),
					due(2, 'not_due', { customer_lead_id: U(40), order_id: U(72), outstanding_paise: 50_000 })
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
					1
				)
			},
			{
				method: 'POST',
				path: '/api/v1/orders/cheques',
				status: 201,
				body: cheque(5, 'in_hand')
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
		due(n, 'overdue', {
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
		await page.getByRole('button', { name: 'Record payment' }).click();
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
		await sheet.getByRole('button', { name: 'Cancel' }).click();
		await expect(page).not.toHaveURL(/cheque_for/);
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

test.describe('Payments: fit', () => {
	test.beforeEach(() => serveAccount());
	for (const screen of FIT_SCREENS) {
		test(`${screen.name}: the screen does not scroll`, async ({ page }) => {
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/receivables',
					status: 200,
					body: fakePage((i) => due(i + 1, i % 3 === 0 ? 'overdue' : 'not_due'), 30)
				},
				{
					method: 'GET',
					path: `/api/v1/orders/receivables/${U(1)}`,
					status: 200,
					body: { ...due(1, 'overdue'), reminders: [] }
				}
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, `/payments/due/${U(1)}`);
			await expectScreenFits(page, page.getByTestId('due-detail'));
		});

		test(`${screen.name}: a deposit slip with its cheques does not scroll the screen`, async ({
			page
		}) => {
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
			await expectScreenFits(page, page.getByTestId('slip-detail'));
		});
	}
});
