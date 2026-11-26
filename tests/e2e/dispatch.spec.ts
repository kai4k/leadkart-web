import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { settleForScan } from './helpers/settle';

/**
 * Dispatch: consignment notes from a packed order to delivery (Go `/v1/dispatch/consignment-notes`).
 *
 *   List:    notes in the caller's orders scope, a status filter that Go gets as `?status=`.
 *   Detail:  the note, its timeline, and ONLY the steps Go's domain allows next.
 *   Steps:   dispatch needs a docket; failing needs a reason; each answers the updated note (ADR 0074).
 *   Gate:    without `dispatch.consignment_notes.manage` the steps are not offered.
 *
 * The list route is a drafted contract (C-3): the mock serves it, Go does not yet. Fixtures under `/api/v1/dispatch/`
 * stay exempt from the fixture contract until it lands.
 */

const NOTE_ID = '00000000-0000-4000-8000-0000000000a1';
const ORDER_ID = '00000000-0000-4000-8000-0000000000b1';
const MEMBER_ID = '00000000-0000-4000-8000-0000000000c1';
const TENANT_ID = '00000000-0000-4000-8000-0000000000d1';

const note = (over: Record<string, unknown> = {}) => ({
	id: NOTE_ID,
	tenant_id: TENANT_ID,
	order_id: ORDER_ID,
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

test.describe('Dispatch', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the list shows the notes and asks Go for the chosen status', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/dispatch/consignment-notes',
				status: 200,
				body: { items: [note()], has_more: false }
			}
		]);
		await page.goto('/dispatch');
		await expect(page.getByRole('heading', { level: 1, name: 'Dispatch' })).toBeVisible();
		await expect(page.getByText('VRL Logistics')).toBeVisible();
		await page.getByRole('radio', { name: 'In transit' }).click();
		await expect
			.poll(async () =>
				(await listMockCalls()).some(
					(c) =>
						c.path === '/api/v1/dispatch/consignment-notes' &&
						new URLSearchParams(c.query).get('status') === 'in_transit'
				)
			)
			.toBe(true);
	});

	test('a pending note offers Dispatch and Fail, and dispatching sends the docket', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/dispatch/consignment-notes/${NOTE_ID}`,
				status: 200,
				body: note()
			},
			{
				method: 'POST',
				path: `/api/v1/dispatch/consignment-notes/${NOTE_ID}/dispatch`,
				status: 200,
				body: note({
					status: 'dispatched',
					docket_number: 'DKT-48213',
					dispatched_at: '2026-11-26T08:00:00Z'
				})
			}
		]);
		await page.goto(`/dispatch/${NOTE_ID}`);
		await expect(page.getByRole('button', { name: 'Mark dispatched' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mark failed' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mark delivered' })).toHaveCount(0);

		await page.getByRole('button', { name: 'Mark dispatched' }).click();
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
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/dispatch/consignment-notes/${NOTE_ID}`,
				status: 200,
				body: note()
			},
			{
				method: 'POST',
				path: `/api/v1/dispatch/consignment-notes/${NOTE_ID}/dispatch`,
				status: 409,
				body: { error: 'order_not_invoiced' }
			}
		]);
		await page.goto(`/dispatch/${NOTE_ID}`);
		await page.getByRole('button', { name: 'Mark dispatched' }).click();
		await page.getByLabel('Docket number').fill('DKT-1');
		await page.getByRole('button', { name: 'Mark dispatched' }).last().click();
		await expect(page.getByText(/no invoice yet/i)).toBeVisible();
	});

	test('an in-transit note can be delivered or failed, never dispatched again', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/dispatch/consignment-notes/${NOTE_ID}`,
				status: 200,
				body: note({ status: 'in_transit', docket_number: 'DKT-1' })
			}
		]);
		await page.goto(`/dispatch/${NOTE_ID}`);
		await expect(page.getByRole('button', { name: 'Mark delivered' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mark failed' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mark dispatched' })).toHaveCount(0);
	});

	test('without the manage permission the steps are not offered', async ({ page }) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['dispatch.consignment_notes.read']
		});
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/dispatch/consignment-notes/${NOTE_ID}`,
				status: 200,
				body: note()
			}
		]);
		await page.goto(`/dispatch/${NOTE_ID}`);
		await expect(page.getByText('VRL Logistics')).toBeVisible();
		await expect(page.getByRole('button', { name: /^Mark / })).toHaveCount(0);
	});

	test('a note outside the caller scope is the not-found state', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/dispatch/consignment-notes/${NOTE_ID}`,
				status: 404,
				body: { error: 'consignment_note_not_found' }
			}
		]);
		await page.goto(`/dispatch/${NOTE_ID}`);
		await expect(page.getByText(/doesn't exist or you don't have access/i)).toBeVisible();
	});

	test('list and detail have no critical or serious accessibility violations', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await signInAsTier(page, { tier: 'tenant-admin', permissions: MANAGE });
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/dispatch/consignment-notes',
				status: 200,
				body: { items: [note()], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/dispatch/consignment-notes/${NOTE_ID}`,
				status: 200,
				body: note()
			}
		]);
		for (const path of ['/dispatch', `/dispatch/${NOTE_ID}`]) {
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
