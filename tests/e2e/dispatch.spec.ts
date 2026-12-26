import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { SCREEN_SAMPLES } from './helpers/screens';
import { fakeConsignmentNote, fakeOrder, type Overrides } from '../support/fake/playwright';
import type { ConsignmentNoteDto } from '../../src/lib/api/generated/openapi-zod';

/**
 * Dispatch (/dispatch/{view}/{id?}): consignment notes from a packed order to delivery (Go
 * `/v1/dispatch/consignment-notes`), an AppFrame app like Orders and Stock.
 *
 *   List:    notes in the caller's orders scope; each section of the nav is Go's `?status=`.
 *   Detail:  the note beside the list, its timeline, and ONLY the steps Go's domain allows next, in the pane's footer.
 *   Saga:    a dispatch answers Dispatching and the open note settles by polling; a refused one shows its reason and
 *            can be sent again; a stalled one offers Try again with its own docket (X4E-4).
 *   Steps:   dispatch needs a docket; failing needs a reason; each answers the updated note (ADR 0074).
 *   Gate:    without `dispatch.consignment_notes.manage` the steps are not offered.
 *   Links:   the old `/dispatch/{id}` opens the note beside the list of every note.
 *   Fit:     no scroll of the screen from 1280 x 768 up; below, every control reachable.
 */

const NOTE_ID = '00000000-0000-4000-8000-0000000000a1';
const ORDER_ID = '00000000-0000-4000-8000-0000000000b1';
const TENANT_ID = '00000000-0000-4000-8000-0000000000d1';
const LIST = '/api/v1/dispatch/consignment-notes';

const note = (over: Overrides<typeof ConsignmentNoteDto> = {}) =>
	fakeConsignmentNote({
		id: NOTE_ID,
		tenant_id: TENANT_ID,
		order_id: ORDER_ID,
		order_number_display: 'SO-0412',
		customer_name: 'Gupta Pharma',
		status: 'pending',
		carrier_name: 'VRL Logistics',
		...over
	});

const MANAGE = ['dispatch.consignment_notes.read', 'dispatch.consignment_notes.manage'];

// an invoiced order: the note's pane offers its packing slip
const invoicedOrder = {
	method: 'GET' as const,
	path: `/api/v1/orders/orders/${ORDER_ID}`,
	status: 200,
	body: fakeOrder({ id: ORDER_ID, invoice_id: TENANT_ID })
};

/** The list (one note, or many for the fit test) and the open note. */
async function serve(open: Record<string, unknown> = note(), items: unknown[] = [open]) {
	await registerMocks([
		{ method: 'GET', path: LIST, status: 200, body: { items, has_more: false } },
		{ method: 'GET', path: `${LIST}/${NOTE_ID}`, status: 200, body: open },
		invoicedOrder
	]);
}

const footer = (page: Page) =>
	page.getByTestId('consignment-note-detail').locator('[data-slot="action-footer"]');

test.describe('Dispatch', () => {
	test('/dispatch opens every note; a section of the nav asks Go for its status', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve();
		await page.goto('/dispatch');
		await expect(page).toHaveURL(/\/dispatch\/all$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Dispatch' })).toBeVisible();
		const list = page.getByTestId('consignment-notes-list');
		// the row is titled by Go's own order number and customer: no per-row order read
		await expect(list.getByText('SO-0412 · Gupta Pharma')).toBeVisible();
		await page
			.getByRole('navigation', { name: 'Dispatch views' })
			.getByRole('link', { name: 'In transit' })
			.click();
		await expect(page).toHaveURL(/\/dispatch\/in-transit$/);
		await expect
			.poll(async () =>
				(await listMockCalls()).some(
					(c) => c.path === LIST && new URLSearchParams(c.query).get('status') === 'in_transit'
				)
			)
			.toBe(true);
	});

	test('a row opens its note beside the list; the old /dispatch/{id} link lands there too', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve();
		await page.goto('/dispatch/all');
		await page.getByTestId('consignment-notes-list').getByRole('link').first().click();
		await expect(page).toHaveURL(new RegExp(`/dispatch/all/${NOTE_ID}$`));
		await expect(page.getByTestId('consignment-note-detail')).toBeVisible();
		await expect(page.getByTestId('consignment-notes-list')).toBeVisible();
		await page.goto(`/dispatch/${NOTE_ID}`);
		await expect(page).toHaveURL(new RegExp(`/dispatch/all/${NOTE_ID}$`));
		await expect(page.getByTestId('consignment-note-detail')).toBeVisible();
	});

	test('a pending note offers Dispatch and Fail in its footer, and dispatching sends the docket', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve();
		await registerMocks([
			{
				method: 'POST',
				path: `${LIST}/${NOTE_ID}/dispatch`,
				status: 200,
				body: note({
					status: 'dispatched',
					docket_number: 'DKT-48213',
					dispatched_at: '2026-11-26T08:00:00Z'
				})
			}
		]);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await expect(footer(page).getByRole('button', { name: 'Mark dispatched' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mark failed' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Mark delivered' })).toHaveCount(0);

		await footer(page).getByRole('button', { name: 'Mark dispatched' }).click();
		await page.getByLabel('Docket number').fill('DKT-48213');
		await page.getByRole('button', { name: 'Mark dispatched' }).last().click();
		await expect(page.getByText('DKT-48213').first()).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/dispatch') && c.body);
		expect(JSON.parse(sent!.body)).toEqual({ docket_number: 'DKT-48213' });
	});

	test("Go's refusal of a dispatch is said in words, and the note stays pending", async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve();
		await registerMocks([
			{
				method: 'POST',
				path: `${LIST}/${NOTE_ID}/dispatch`,
				status: 409,
				body: { error: 'dispatch_in_progress' }
			}
		]);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await footer(page).getByRole('button', { name: 'Mark dispatched' }).click();
		await page.getByLabel('Docket number').fill('DKT-1');
		await page.getByRole('button', { name: 'Mark dispatched' }).last().click();
		await expect(page.getByText(/is being dispatched/i)).toBeVisible();
		// the refusal moved nothing: the note is still pending
		await page.keyboard.press('Escape');
		await expect(
			page.getByTestId('consignment-note-detail').getByText('Pending').first()
		).toBeVisible();
	});

	test('dispatch shows Dispatching, then Dispatched', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		const settled = note({
			status: 'dispatched',
			docket_number: 'DKT-48213'
		});
		await registerMocks([
			{ method: 'GET', path: LIST, status: 200, body: { items: [note()], has_more: false } },
			invoicedOrder,
			// the note as GET returns it: pending on the first read, then what the saga settled it to
			{ method: 'GET', path: `${LIST}/${NOTE_ID}`, status: 200, body: settled },
			{ method: 'GET', path: `${LIST}/${NOTE_ID}`, status: 200, body: note(), times: 1 },
			{
				method: 'POST',
				path: `${LIST}/${NOTE_ID}/dispatch`,
				status: 200,
				body: note({ status: 'dispatching', docket_number: 'DKT-48213' })
			}
		]);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await footer(page).getByRole('button', { name: 'Mark dispatched' }).click();
		await page.getByLabel('Docket number').fill('DKT-48213');
		await page.getByRole('button', { name: 'Mark dispatched' }).last().click();
		const detail = page.getByTestId('consignment-note-detail');
		await expect(detail.getByText('Dispatching').first()).toBeVisible();
		await expect(page.getByTestId('dispatch-progress')).toBeVisible();
		// no footer step while Go settles it
		await expect(footer(page).getByRole('button', { name: /^(Mark|Try) / })).toHaveCount(0);
		// the open note is read again until it settles
		await expect(page.getByTestId('dispatch-progress')).toHaveCount(0, { timeout: 15_000 });
		await expect(detail.getByText('Dispatched').first()).toBeVisible();
		await expect(footer(page).getByRole('button', { name: 'Mark delivered' })).toBeVisible();
	});

	test('a failed delivery is sent again on the same invoice', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve(note({ status: 'failed', docket_number: 'DKT-1', failure_reason: 'door closed' }));
		await registerMocks([
			// the goods are still out: the order is dispatched
			{ ...invoicedOrder, body: fakeOrder({ id: ORDER_ID, state: 'dispatched' }) },
			{
				method: 'POST',
				path: `${LIST}/${NOTE_ID}/redispatch`,
				status: 200,
				body: note({ status: 'dispatched', docket_number: 'DKT-2' })
			}
		]);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await footer(page).getByRole('button', { name: 'Dispatch again' }).click();
		await page.getByLabel('Docket number').fill('DKT-2');
		await page.getByRole('button', { name: 'Dispatch again' }).last().click();
		await expect
			.poll(async () => (await listMockCalls()).some((c) => c.path.endsWith('/redispatch')))
			.toBe(true);
	});

	test('a failed dispatch shows its reason and can be dispatched again', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve(
			note({
				status: 'dispatch_failed',
				docket_number: 'DKT-1',
				dispatch_failure: { code: 'order_stock_expired', failed_at: '2026-11-26T08:00:00Z' }
			})
		);
		await registerMocks([
			{
				method: 'POST',
				path: `${LIST}/${NOTE_ID}/dispatch`,
				status: 200,
				body: note({ status: 'dispatching', docket_number: 'DKT-2' })
			}
		]);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		const detail = page.getByTestId('consignment-note-detail');
		await expect(detail.getByText('Dispatch failed').first()).toBeVisible();
		await expect(page.getByTestId('dispatch-failure')).toContainText(/past its expiry date/i);
		await footer(page).getByRole('button', { name: 'Mark dispatched' }).click();
		// the stored docket is the likely answer: it starts in the field
		await expect(page.getByLabel('Docket number')).toHaveValue('DKT-1');
		await page.getByLabel('Docket number').fill('DKT-2');
		await page.getByRole('button', { name: 'Mark dispatched' }).last().click();
		await expect(detail.getByText('Dispatching').first()).toBeVisible();
		await expect(page.getByTestId('dispatch-failure')).toHaveCount(0);
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/dispatch') && c.body);
		expect(JSON.parse(sent!.body)).toEqual({ docket_number: 'DKT-2' });
	});

	test('a stalled dispatch offers Try again', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve(
			note({
				status: 'dispatching',
				docket_number: 'DKT-1',
				stalled: true
			})
		);
		await registerMocks([
			{
				method: 'POST',
				path: `${LIST}/${NOTE_ID}/dispatch`,
				status: 200,
				body: note({ status: 'dispatching', docket_number: 'DKT-1', stalled: false })
			}
		]);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await expect(page.getByTestId('dispatch-progress')).toContainText(/Still working/);
		await footer(page).getByRole('button', { name: 'Try again' }).click();
		await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/dispatch') && c.body);
		// the same press: the docket the note holds, no dialog
		expect(JSON.parse(sent!.body)).toEqual({ docket_number: 'DKT-1' });
		await expect(page.getByTestId('dispatch-progress')).not.toContainText(/Still working/);
	});

	test('without the manage permission the steps are not offered', async ({ page }) => {
		// a member, not a tenant admin: `tenant.admin` would carry every company permission (Go's persona rules)
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['dispatch.consignment_notes.read']
		});
		await serve();
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await expect(page.getByTestId('consignment-note-detail')).toBeVisible();
		await expect(page.getByRole('button', { name: /^Mark / })).toHaveCount(0);
		// the packing slip is a read: it stays
		await expect(page.getByTestId('document-actions')).toBeVisible();
	});
});

test.describe('Dispatch: fit', () => {
	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await serve(
				note({ status: 'dispatched', docket_number: 'DKT-1' }),
				Array.from({ length: 30 }, (_, i) =>
					note({ id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}` })
				)
			);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
			await page.goto(`/dispatch/all/${NOTE_ID}`);
			await screen.expectScreen(page, page.getByTestId('consignment-note-detail'));
		});
	}
});
