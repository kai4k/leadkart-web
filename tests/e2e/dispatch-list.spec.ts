import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { BulkDispatchResponse } from '../../src/lib/api/generated/openapi-zod';
import { fake, fakeConsignmentNote } from '../support/fake/playwright';

/**
 * The consignment notes list on the shared list frame: Go's filters, sorts and search, and bulk mark dispatched
 * (pending view only), on a desktop and on a phone.
 */

const LIST = '/api/v1/dispatch/consignment-notes';
const BULK = `${LIST}/dispatches`;
const PERMISSIONS = ['dispatch.consignment_notes.read', 'dispatch.consignment_notes.manage'];

const noteId = (n: number) => `00000000-0000-4000-8000-0000000000a${n}`;
const note = (n: number, customer: string) =>
	fakeConsignmentNote({
		id: noteId(n),
		order_number_display: `SO-041${n}`,
		customer_name: customer,
		status: 'pending',
		carrier_name: 'VRL Logistics'
	});

async function open(page: Page, path: string) {
	await signInAsTier(page, { tier: 'tenant-user', permissions: PERMISSIONS });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

const listCalls = async () =>
	(await listMockCalls())
		.filter((c) => c.method === 'GET' && c.path === LIST)
		.map((c) => new URLSearchParams(c.query));

const tickAll = async (page: Page) => {
	const boxes = page.getByTestId('consignment-notes-list').getByRole('checkbox');
	await expect(boxes).toHaveCount(2);
	for (const box of await boxes.all()) await box.click();
};

test.beforeEach(async () => {
	await resetMock();
	await registerMocks([
		{
			method: 'GET',
			path: LIST,
			status: 200,
			body: {
				items: [note(1, 'Gupta Pharma'), note(2, 'Shah Medicos')],
				has_more: false,
				sort: 'created:desc'
			}
		},
		{
			method: 'GET',
			path: LIST,
			query: { sort: 'expected_delivery:asc' },
			status: 200,
			// no echoed `sort`: the contract's response enum only knows the default order
			body: { items: [note(1, 'Gupta Pharma')], has_more: false }
		},
		{
			method: 'POST',
			path: BULK,
			status: 200,
			body: fake(BulkDispatchResponse, {
				dispatched: 1,
				skipped: [{ consignment_note_id: noteId(2), code: 'dispatch_in_progress' }]
			})
		}
	]);
});

test.describe('Dispatch list', () => {
	test('filters, sort and the typed search reach Go', async ({ page }) => {
		await open(page, '/dispatch/all?carrier=VRL+Logistics&sort=expected_delivery:asc');
		await expect(page.getByTestId('consignment-notes-list').getByText('Gupta')).toBeVisible();
		await expect.poll(async () => (await listCalls()).length).toBeGreaterThan(0);
		const sent = (await listCalls()).at(-1)!;
		expect(sent.getAll('carrier')).toEqual(['VRL Logistics']);
		expect(sent.get('sort')).toBe('expected_delivery:asc');
		await page.getByRole('searchbox', { name: 'Search by docket or customer' }).fill('Gupta');
		await expect.poll(async () => (await listCalls()).at(-1)!.get('customer')).toBe('Gupta');
		expect(page.url()).not.toContain('Gupta');
	});

	test('a view that is not pending offers nothing to tick', async ({ page }) => {
		await open(page, '/dispatch/all');
		const list = page.getByTestId('consignment-notes-list');
		await expect(list.getByText('SO-0411 · Gupta Pharma')).toBeVisible();
		await expect(list.getByRole('checkbox')).toHaveCount(0);
	});

	test('bulk mark dispatched sends a docket per note and keeps the skipped ticked and in the sheet', async ({
		page
	}) => {
		await open(page, '/dispatch/pending');
		await tickAll(page);
		await page.getByRole('button', { name: 'Mark dispatched' }).click();
		const sheet = page.getByRole('dialog', { name: 'Mark dispatched' });
		await sheet.getByRole('button', { name: 'Mark dispatched' }).click();
		// every docket is required: nothing is sent without them
		await expect(sheet.getByText('This field is required.')).toHaveCount(2);
		expect((await listMockCalls()).filter((c) => c.path === BULK)).toHaveLength(0);
		await sheet.getByLabel('Docket number for SO-0411 · Gupta Pharma').fill('DKT-1');
		await sheet.getByLabel('Docket number for SO-0412 · Shah Medicos').fill('DKT-2');
		await sheet.getByRole('button', { name: 'Mark dispatched' }).click();
		await expect(
			page.getByText('1 sent for dispatch, 1 skipped (1 already being dispatched)')
		).toBeVisible();
		const [call] = (await listMockCalls()).filter((c) => c.path === BULK);
		expect(JSON.parse(call!.body).consignment_notes).toEqual(
			expect.arrayContaining([
				{ consignment_note_id: noteId(1), docket_number: 'DKT-1' },
				{ consignment_note_id: noteId(2), docket_number: 'DKT-2' }
			])
		);
		expect(call!['x-command-id']).toBeTruthy();
		// the sheet stays with the skipped note and the docket typed for it
		await expect(sheet.getByRole('textbox')).toHaveCount(1);
		await expect(sheet.getByRole('textbox')).toHaveValue(/^DKT-[12]$/);
		await sheet.getByRole('button', { name: 'Cancel' }).click();
		await expect(sheet).toBeHidden();
		await expect(
			page.getByTestId('consignment-notes-list').getByRole('checkbox', { checked: true })
		).toHaveCount(1);
	});
});

test.describe('Dispatch list on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

	test('the bar replaces the tab bar and the dockets open in a bottom sheet', async ({ page }) => {
		await open(page, '/dispatch/pending');
		await tickAll(page);
		await expect(page.locator('[data-shell="tabbar"]')).toHaveAttribute('data-occupant', 'bulk');
		await page
			.getByRole('button', { name: /Mark dispatched|Dispatch/ })
			.last()
			.click();
		const sheet = page.getByRole('dialog', { name: 'Mark dispatched' });
		await expect(sheet).toHaveAttribute('data-side', 'bottom');
		await expect(sheet.getByLabel('Docket number for SO-0411 · Gupta Pharma')).toBeVisible();
	});
});
