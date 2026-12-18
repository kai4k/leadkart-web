import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { CATALOG_LOOKUPS, EMPTY_STOCK_PAGE, STOCK_READ } from './helpers/stock-fixtures';
import { settleForScan } from './helpers/settle';
import { SCREEN_SAMPLES } from './helpers/screens';
import { fakeConsignmentNote, type Overrides } from '../support/fake/playwright';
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

/** The list (one note, or many for the fit test) and the open note. */
async function serve(open: Record<string, unknown> = note(), items: unknown[] = [open]) {
	await registerMocks([
		{ method: 'GET', path: LIST, status: 200, body: { items, has_more: false } },
		{ method: 'GET', path: `${LIST}/${NOTE_ID}`, status: 200, body: open }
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
		await expect(footer(page).getByRole('button', { name: 'Mark failed' })).toBeVisible();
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

	test('a dispatched note offers Delivered as its one main step, In transit beside it', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve(note({ status: 'dispatched', docket_number: 'DKT-1' }));
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await expect(footer(page).getByRole('button', { name: 'Mark delivered' })).toBeVisible();
		await expect(footer(page).getByRole('button', { name: 'Mark in transit' })).toBeVisible();
		await expect(footer(page).getByRole('button', { name: 'Mark failed' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mark dispatched' })).toHaveCount(0);
	});

	test('an in-transit note can be delivered or failed, never dispatched again', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve(note({ status: 'in_transit', docket_number: 'DKT-1' }));
		await registerMocks([
			{
				method: 'POST',
				path: `${LIST}/${NOTE_ID}/delivered`,
				status: 200,
				body: note({
					status: 'delivered',
					docket_number: 'DKT-1',
					delivered_at: '2026-11-27T08:00:00Z'
				})
			}
		]);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await expect(footer(page).getByRole('button', { name: 'Mark failed' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mark dispatched' })).toHaveCount(0);
		await footer(page).getByRole('button', { name: 'Mark delivered' }).click();
		await expect(page.getByText(/completing it is a step in Orders/)).toBeVisible();
		await page.getByRole('button', { name: 'Mark delivered' }).last().click();
		await expect(page.getByText('Marked delivered')).toBeVisible();
		await expect(footer(page)).toHaveCount(0);
	});

	test('dispatch shows Dispatching, then Dispatched', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		const settled = note({
			status: 'dispatched',
			docket_number: 'DKT-48213'
		});
		await registerMocks([
			{ method: 'GET', path: LIST, status: 200, body: { items: [note()], has_more: false } },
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
		await expect(footer(page)).toHaveCount(0);
		// the open note is read again until it settles
		await expect(page.getByTestId('dispatch-progress')).toHaveCount(0, { timeout: 15_000 });
		await expect(detail.getByText('Dispatched').first()).toBeVisible();
		await expect(footer(page).getByRole('button', { name: 'Mark delivered' })).toBeVisible();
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

	test('a withdrawn note has its own view, says why it must not leave and offers no step', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve(note({ status: 'withdrawn', withdrawn_at: '2026-12-10T09:00:00Z' }));
		await page.goto(`/dispatch/withdrawn/${NOTE_ID}`);
		const detail = page.getByTestId('consignment-note-detail');
		await expect(detail.getByTestId('dispatch-withdrawn')).toContainText(
			'Its order went back to its quotation, so it must not leave.'
		);
		await expect(detail.getByTestId('consignment-timeline').getByText('Withdrawn')).toBeVisible();
		await expect(detail.getByRole('button')).toHaveCount(0);
		const calls = await listMockCalls();
		expect(calls.some((c) => c.path === LIST && c.query?.includes('status=withdrawn'))).toBe(true);
	});

	test('a dispatching note names the packing that waits on it', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve(
			note({
				status: 'dispatching',
				docket_number: 'DKT-1',
				pending_repack: Object.assign(
					{ packed_at: '2026-12-11T10:30:00Z', carrier_name: 'Gati' },
					{ box_count: 2, weight_grams: 8000 }
				)
			})
		);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await expect(page.getByTestId('dispatch-repack')).toContainText(
			'2 boxes, 8 kg, Gati. Used if this dispatch does not go through.'
		);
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

	test('a reader who may not manage is not told to press Try again', async ({ page }) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['dispatch.consignment_notes.read']
		});
		await serve(note({ status: 'dispatching', docket_number: 'DKT-1', stalled: true }));
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await expect(page.getByTestId('dispatch-progress')).toContainText(/Still working/);
		await expect(page.getByTestId('dispatch-progress')).not.toContainText(/Try again/);
		await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
	});

	test('the stock lists are re-read only after the settle, not on the press', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: [...MANAGE, ...STOCK_READ] });
		const stockReads = async () =>
			(await listMockCalls()).filter((c) => c.path === '/api/v1/inventory/products').length;
		const dock = (href: string) =>
			page.getByRole('navigation', { name: 'Apps' }).locator(`a[href^="${href}"]`);
		await registerMocks([
			...CATALOG_LOOKUPS,
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			{ method: 'GET', path: LIST, status: 200, body: { items: [note()], has_more: false } },
			// pending on the first read, still dispatching on every read after it
			{
				method: 'GET',
				path: `${LIST}/${NOTE_ID}`,
				status: 200,
				body: note({ status: 'dispatching', docket_number: 'DKT-1' })
			},
			{ method: 'GET', path: `${LIST}/${NOTE_ID}`, status: 200, body: note(), times: 1 },
			{
				method: 'POST',
				path: `${LIST}/${NOTE_ID}/dispatch`,
				status: 200,
				body: note({ status: 'dispatching', docket_number: 'DKT-1' })
			}
		]);
		// Stock is read once and kept (30 s); then the note is dispatched from the Dispatch app
		await page.goto('/inventory/medicines');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect.poll(stockReads).toBeGreaterThan(0);
		const before = await stockReads();
		const firstRead = Date.now();
		await dock('/dispatch').click();
		await page.getByTestId('consignment-notes-list').getByRole('link').first().click();
		await footer(page).getByRole('button', { name: 'Mark dispatched' }).click();
		await page.getByLabel('Docket number').fill('DKT-1');
		await page.getByRole('button', { name: 'Mark dispatched' }).last().click();
		const detail = page.getByTestId('consignment-note-detail');
		await expect(detail.getByText('Dispatching').first()).toBeVisible();

		// the press moved no stock: Stock opens from its cache, with no new read
		await dock('/inventory').click();
		await expect(page.getByRole('heading', { level: 1, name: 'Stock' })).toBeVisible();
		await page.waitForTimeout(500);
		expect(await stockReads()).toBe(before);

		// the note settles while it is open; only then are the stock lists stale
		await registerMocks([
			{
				method: 'GET',
				path: `${LIST}/${NOTE_ID}`,
				status: 200,
				body: note({ status: 'dispatched', docket_number: 'DKT-1' })
			}
		]);
		await dock('/dispatch').click();
		await page.getByTestId('consignment-notes-list').getByRole('link').first().click();
		await expect(detail.getByText('Dispatched').first()).toBeVisible({ timeout: 15_000 });
		await dock('/inventory').click();
		await expect.poll(stockReads).toBeGreaterThan(before);
		// inside the 30 s staleTime, so the second read is the invalidation and not the cache going stale
		expect(Date.now() - firstRead).toBeLessThan(30_000);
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
	});

	test('a note outside the caller scope is the not-found state', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await registerMocks([
			{ method: 'GET', path: LIST, status: 200, body: { items: [], has_more: false } },
			{
				method: 'GET',
				path: `${LIST}/${NOTE_ID}`,
				status: 404,
				body: { error: 'consignment_note_not_found' }
			}
		]);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		// Go's code has its own line (code-copy wins over the pane's generic 404 line, errors.ts describeError)
		await expect(page.getByText(/isn't in your view any more/i)).toBeVisible();
	});

	test('list and open note have no critical or serious accessibility violations', async ({
		page
	}) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await serve();
		for (const path of ['/dispatch/all', `/dispatch/all/${NOTE_ID}`]) {
			await page.goto(path);
			await expect(page.getByText('VRL Logistics').first()).toBeVisible();
			await settleForScan(page);
			const results = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
				.include('main')
				.analyze();
			const blocking = results.violations.filter(
				(v) => v.impact === 'critical' || v.impact === 'serious'
			);
			expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
		}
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
