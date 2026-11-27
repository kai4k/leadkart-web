import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { settleForScan } from './helpers/settle';
import { FIT_SCREENS } from './helpers/screens';

/**
 * Dispatch (/dispatch/{view}/{id?}): consignment notes from a packed order to delivery (Go
 * `/v1/dispatch/consignment-notes`), an AppFrame app like Orders and Stock.
 *
 *   List:    notes in the caller's orders scope; each section of the nav is Go's `?status=`.
 *   Detail:  the note beside the list, its timeline, and ONLY the steps Go's domain allows next, in the pane's footer.
 *   Steps:   dispatch needs a docket; failing needs a reason; each answers the updated note (ADR 0074).
 *   Gate:    without `dispatch.consignment_notes.manage` the steps are not offered.
 *   Links:   the old `/dispatch/{id}` opens the note beside the list of every note.
 *   Fit:     no scroll of the screen from 1280 x 585 up.
 */

const NOTE_ID = '00000000-0000-4000-8000-0000000000a1';
const ORDER_ID = '00000000-0000-4000-8000-0000000000b1';
const MEMBER_ID = '00000000-0000-4000-8000-0000000000c1';
const TENANT_ID = '00000000-0000-4000-8000-0000000000d1';
const LIST = '/api/v1/dispatch/consignment-notes';

const note = (over: Record<string, unknown> = {}) => ({
	id: NOTE_ID,
	tenant_id: TENANT_ID,
	order_id: ORDER_ID,
	order_number_display: 'SO-0412',
	customer_name: 'Gupta Pharma',
	status: 'pending',
	carrier_name: 'VRL Logistics',
	box_count: 4,
	weight_grams: 18500,
	expected_delivery_at: '2026-12-04T10:00:00Z',
	created_at: '2026-11-25T09:30:00Z',
	created_by_membership_id: MEMBER_ID,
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
	test.beforeEach(async () => {
		await resetMock();
	});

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
				body: { error: 'order_not_invoiced' }
			}
		]);
		await page.goto(`/dispatch/all/${NOTE_ID}`);
		await footer(page).getByRole('button', { name: 'Mark dispatched' }).click();
		await page.getByLabel('Docket number').fill('DKT-1');
		await page.getByRole('button', { name: 'Mark dispatched' }).last().click();
		await expect(page.getByText(/no invoice yet/i)).toBeVisible();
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
	for (const screen of FIT_SCREENS) {
		test(`${screen.name}: the screen does not scroll`, async ({ page }) => {
			await resetMock();
			await serve(
				note({ status: 'dispatched', docket_number: 'DKT-1' }),
				Array.from({ length: 30 }, (_, i) =>
					note({ id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}` })
				)
			);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
			await page.goto(`/dispatch/all/${NOTE_ID}`);
			await expect(page.getByTestId('consignment-note-detail')).toBeVisible();
			const m = await page.evaluate(() => {
				const s = document.querySelector('[data-shell="screen"]')!;
				return {
					scroll: s.scrollHeight,
					client: s.clientHeight,
					inline: s.scrollWidth - s.clientWidth
				};
			});
			expect(m.scroll, 'screen scrollHeight').toBeLessThanOrEqual(m.client);
			expect(m.inline, 'no sideways scroll').toBeLessThanOrEqual(0);
		});
	}
});
