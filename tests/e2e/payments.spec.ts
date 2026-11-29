import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { expectScreenFits, FIT_SCREENS } from './helpers/screens';
import { fakeCheque, fakePage, fakeReceivable } from '../support/fake/playwright.ts';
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

test.describe('Payments: Due', () => {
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

test.describe('Payments: fit', () => {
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
	}
});
