import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fake } from '../support/fake/playwright.ts';
import { StockCountDto } from '../../src/lib/api/generated/contract/schema/StockCountDto';

/** Stock counts (`/inventory/counts/{id?}`): type what is on the shelf, send it, and someone else approves it. */

const ID = '00000000-0000-4000-8000-000000002201';
const BATCH = '00000000-0000-4000-8000-000000002202';
const BASE = '/api/v1/inventory/stock-counts';

const count = (over: Record<string, unknown> = {}, line: Record<string, unknown> = {}) =>
	fake(StockCountDto, {
		id: ID,
		state: 'open',
		line_count: 1,
		counted_count: 0,
		difference_count: 0,
		submitted_by_me: false,
		return_reason: undefined,
		lines: [
			{
				batch: { id: BATCH, number: 'B-100' },
				product: { id: ID, name: 'Paracetamol 500', sku: 'PCM' },
				on_hand: 12,
				system_qty: undefined,
				counted: undefined,
				difference: undefined,
				moved: false,
				...line
			}
		],
		...over
	});

const reads = (c: object) => [
	{ method: 'GET' as const, path: BASE, status: 200, body: { items: [c], has_more: false } },
	{ method: 'GET' as const, path: `${BASE}/${ID}`, status: 200, body: c }
];

async function open(page: Page, permissions: string[]) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(`/inventory/counts/${ID}`);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Stock counts', () => {
	test('a typed quantity is saved and shows its difference', async ({ page }) => {
		await registerMocks([
			...reads(count()),
			{
				method: 'PUT',
				path: `${BASE}/${ID}/lines`,
				status: 200,
				body: count(
					{ counted_count: 1, difference_count: 1 },
					{ counted: 9, system_qty: 12, difference: -3 }
				)
			}
		]);
		await open(page, ['inventory.stock.manage']);
		const detail = page.getByTestId('stock-count-detail');
		await detail.getByRole('button', { name: /Counted packs/ }).click();
		// the editor is a popover, outside the pane
		await page.getByRole('spinbutton', { name: 'Counted packs' }).fill('9');
		await page.keyboard.press('Enter');
		await expect(detail).toContainText('−3');
		const put = (await listMockCalls()).find((c) => c.method === 'PUT');
		expect(JSON.parse(put!.body)).toEqual({ lines: [{ batch_id: BATCH, counted: 9 }] });
	});

	test('an approver approves a count someone else sent', async ({ page }) => {
		const sent = { state: 'submitted', counted_count: 1 };
		await registerMocks([
			...reads(count(sent, { counted: 12, difference: 0 })),
			{
				method: 'POST',
				path: `${BASE}/${ID}/approve`,
				status: 200,
				body: count({ state: 'posted', posted_by_name: 'Neha Rao' })
			}
		]);
		await open(page, ['inventory.stock.approve']);
		const detail = page.getByTestId('stock-count-detail');
		await detail.getByRole('button', { name: 'Approve' }).click();
		await page.getByRole('alertdialog').getByRole('button', { name: 'Approve' }).click();
		await expect(detail).toContainText('Approved by Neha Rao');
	});
});
