import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './helpers/test';
import { resetMock, registerMock, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { settleForScan } from './helpers/settle';
import { SCREEN_SAMPLES } from './helpers/screens';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { fake, fakePermissionRequest, type Overrides } from '../support/fake/playwright';
import {
	CreatePermissionRequestResponse,
	type PermissionRequestDto
} from '../../src/lib/api/generated/openapi-zod';

/**
 * Permission-elevation requests (ADR 0055 / Wave 9.1e).
 *
 *   Discovery:
 *     Command palette → /approvals
 *   Positive:
 *     Empty inbox renders
 *     List renders submitted requests
 *     Create drawer submits + closes
 *   Negative:
 *     Reason too short: Zod field error
 *     409 duplicate request: form banner
 *   Approver flow:
 *     Tab switch to ?role=approver fetches the approval queue
 *     Approve mutation fires
 *     Deny without reason: client-side error
 */

// UUIDv4 RFC 4122 — Zod 4's .uuid() validates the variant nibble (4th
// group must start 8/9/a/b). Fixtures here use proper RFC-compliant
// IDs so the response parser doesn't reject them.
const REQUEST_ID = '00000000-0000-4000-8000-000000000001';
const REQUEST_ID_ALT = '00000000-0000-4000-8000-000000000002';
const ANOTHER_MEMBERSHIP = '00000000-0000-4000-8000-0000000000ff';

function makeRequest(over: Overrides<typeof PermissionRequestDto> = {}) {
	return fakePermissionRequest({
		id: REQUEST_ID,
		tenant_id: TEST_TENANT_ID,
		requester_membership_id: TEST_MEMBERSHIP_ID,
		permission: 'identity.users.create',
		state: 'pending',
		...over
	});
}

test.describe('Permission requests — discovery', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the command palette (Ctrl+K) reaches /approvals for a tenant admin', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		await registerMock({
			method: 'GET',
			path: '/api/v1/permission-requests',
			status: 200,
			body: { requests: [], has_more: false, sort: 'created:asc' }
		});

		// the dock lists apps, not pages: the palette is the way to a page the dock does not name
		await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
		await page.keyboard.press('Control+k');
		await page
			.getByRole('dialog')
			.getByRole('option', { name: /^approvals$/i })
			.click();
		await page.waitForURL(/\/approvals\/mine\/permissions$/);
		await expect(
			page.locator('#main-content').getByRole('heading', {
				level: 1,
				name: /approvals/i
			})
		).toBeVisible();
	});
});

test.describe('Permission requests — requester flow', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('empty state + open create drawer', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		await registerMock({
			method: 'GET',
			path: '/api/v1/permission-requests',
			status: 200,
			body: { requests: [], has_more: false, sort: 'created:asc' }
		});
		await page.goto('/approvals');
		// the page is server-rendered: a click before hydration is lost, and the next `fill` then waits out its timeout
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expect(page.getByText(/no requests yet/i)).toBeVisible();
		await page
			.locator('#main-content')
			.getByRole('button', { name: /request permission/i })
			.first()
			.click();
		await expect(page.getByRole('heading', { name: 'Request permission' })).toBeVisible();
	});

	test('list renders requests + clicking a row navigates to detail', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		const r = makeRequest();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: { requests: [r], has_more: false, sort: 'created:asc' }
			},
			{
				method: 'GET',
				path: `/api/v1/permission-requests/${r.id}`,
				status: 200,
				body: r
			}
		]);
		await page.goto('/approvals');
		// the page is server-rendered: a click before hydration is lost, and the next `fill` then waits out its timeout
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		// a row names the permission by what it allows (RW2-M20), not by its key
		await expect(page.getByText('Invite new members')).toBeVisible();
		await page.getByText('Invite new members').click();
		await page.waitForURL(new RegExp(`/approvals/mine/permissions/${r.id}$`));
		await expect(page.getByTestId('permission-request-detail')).toBeVisible();
	});

	test('create happy path: 201 → drawer closes + toast', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: { requests: [], has_more: false, sort: 'created:asc' }
			},
			{
				method: 'POST',
				path: '/api/v1/permission-requests',
				status: 201,
				body: fake(CreatePermissionRequestResponse, {
					request_id: '00000000-0000-4000-8000-000000000104',
					status: 'pending'
				})
			},
			// the request just made opens beside the list
			{
				method: 'GET',
				path: '/api/v1/permission-requests/00000000-0000-4000-8000-000000000104',
				status: 200,
				body: makeRequest({
					id: '00000000-0000-4000-8000-000000000104',
					requester_membership_id: TEST_MEMBERSHIP_ID
				})
			}
		]);
		await page.goto('/approvals');
		// the page is server-rendered: a click before hydration is lost, and the next `fill` then waits out its timeout
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page
			.locator('#main-content')
			.getByRole('button', { name: /request permission/i })
			.first()
			.click();

		await page.locator('select[name="permission"]').selectOption('identity.users.create');
		await page
			.locator('#create-permission-request-form textarea')
			.fill('Onboarding a new dispatch team next week');
		await page.locator('button[type="submit"][form="create-permission-request-form"]').click();

		await expect(page.getByText(/request submitted/i)).toBeVisible({ timeout: 5000 });
	});

	test('reason too short: Zod field error, no POST fires', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		await registerMock({
			method: 'GET',
			path: '/api/v1/permission-requests',
			status: 200,
			body: { requests: [], has_more: false, sort: 'created:asc' }
		});
		await page.goto('/approvals');
		// the page is server-rendered: a click before hydration is lost, and the next `fill` then waits out its timeout
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page
			.locator('#main-content')
			.getByRole('button', { name: /request permission/i })
			.first()
			.click();

		await page.locator('select[name="permission"]').selectOption('identity.users.create');
		await page.locator('#create-permission-request-form textarea').fill('too short');
		await page.locator('button[type="submit"][form="create-permission-request-form"]').click();

		await expect(page.getByText(/at least 10/i)).toBeVisible({ timeout: 3000 });
	});
});

test.describe('Permission requests — approver flow', () => {
	test.beforeEach(async () => {
		await resetMock();
		// who asked: one names read for the queue page, and one for an open request (RW2-I11)
		await registerMock({
			method: 'GET',
			path: '/api/v1/users/names',
			status: 200,
			body: { names: [{ id: ANOTHER_MEMBERSHIP, display_name: 'Ravi Kumar', status: 'active' }] }
		});
	});

	test('switching to approver tab fetches the approval queue', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		const otherUserReq = makeRequest({
			requester_membership_id: ANOTHER_MEMBERSHIP,
			id: REQUEST_ID_ALT
		});
		// Both /permission-requests (requester) and /permission-requests?role=approver
		// resolve to the same pathname for the mock-server. Return the
		// other-user request — when we look at the approver queue we'll see it.
		await registerMock({
			method: 'GET',
			path: '/api/v1/permission-requests',
			status: 200,
			body: { requests: [otherUserReq], has_more: false, sort: 'created:asc' }
		});
		await page.goto('/approvals/queue/permissions');
		// the page is server-rendered: a click before hydration is lost, and the next `fill` then waits out its timeout
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const row = page.getByTestId('permission-requests-list').getByRole('link').first();
		await expect(row).toContainText('Invite new members');
		// the approver sees who asked (RW2-I11)
		await expect(row).toContainText('Ravi Kumar');
	});

	test("a link to someone else's request opens it in the approver's box, naming who asked", async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		const req = makeRequest({ requester_membership_id: ANOTHER_MEMBERSHIP, id: REQUEST_ID_ALT });
		await registerMocks([
			{ method: 'GET', path: `/api/v1/permission-requests/${req.id}`, status: 200, body: req },
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: { requests: [{ ...req, can_approve: true }], has_more: false, sort: 'created:asc' }
			}
		]);
		await page.goto(`/approvals/${req.id}`);
		await expect(page).toHaveURL(new RegExp(`/approvals/queue/permissions/${req.id}$`));
		const detail = page.getByTestId('permission-request-detail');
		await expect(detail.getByText('Requested by')).toBeVisible();
		await expect(detail.getByText('Ravi Kumar')).toBeVisible();
	});

	test('detail page surfaces Approve and Deny actions for the approver', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		const otherUserReq = makeRequest({
			requester_membership_id: ANOTHER_MEMBERSHIP,
			id: REQUEST_ID_ALT
		});
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/permission-requests/${otherUserReq.id}`,
				status: 200,
				body: otherUserReq
			},
			// The approver queue is where Go says what the caller may do with it.
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: {
					requests: [{ ...otherUserReq, can_approve: true }],
					has_more: false,
					sort: 'created:asc'
				}
			},
			{
				method: 'POST',
				path: `/api/v1/permission-requests/${otherUserReq.id}/approve`,
				status: 200,
				body: { ...otherUserReq, state: 'approved' }
			}
		]);
		await page.goto(`/approvals/queue/permissions/${otherUserReq.id}`);
		// the page is server-rendered: a click before hydration is lost, and the next `fill` then waits out its timeout
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		// Wait for capabilities + detail to load — Approve only appears once
		// callerMembershipId is populated AND query.data is in.
		const detail = page.getByTestId('permission-request-detail');
		await expect(detail).toBeVisible();
		await expect(detail.getByRole('button', { name: /^approve$/i })).toBeVisible({
			timeout: 5000
		});
		await expect(detail.getByRole('button', { name: /^deny$/i })).toBeVisible();
		await detail.getByRole('button', { name: /^approve$/i }).click();
		// Approve asks for an optional note first, then Go answers the request (written into the page)
		await page
			.getByRole('dialog', { name: 'Approve this request' })
			.getByRole('button', { name: /^approve$/i })
			.click();
		// the toast itself: a toast posted before the lazy toaster arrived is also read out by the page's own announcer
		// (ToasterLoader), so the words are on the page twice for a while (heavy run 2026-12-12, Firefox under load)
		await expect(
			page.locator('[data-sonner-toast]').filter({ hasText: /request approved/i })
		).toBeVisible({ timeout: 5000 });
		await expect(detail.getByText('Approved')).toBeVisible();
	});

	test('Go says the caller may deny but not approve: only Deny is offered', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		const req = makeRequest({ requester_membership_id: ANOTHER_MEMBERSHIP, id: REQUEST_ID_ALT });
		await registerMocks([
			{ method: 'GET', path: `/api/v1/permission-requests/${req.id}`, status: 200, body: req },
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: { requests: [{ ...req, can_approve: false }], has_more: false, sort: 'created:asc' }
			}
		]);
		await page.goto(`/approvals/queue/permissions/${req.id}`);
		// the page is server-rendered: a click before hydration is lost, and the next `fill` then waits out its timeout
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expect(page.getByRole('button', { name: /^deny$/i })).toBeVisible({ timeout: 5000 });
		await expect(page.getByRole('button', { name: /^approve$/i })).toHaveCount(0);
	});

	test('a request the queue does not list: Deny is still offered (Go shows the detail only to someone who may deny), Approve is not', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		const req = makeRequest({ requester_membership_id: ANOTHER_MEMBERSHIP, id: REQUEST_ID_ALT });
		await registerMocks([
			{ method: 'GET', path: `/api/v1/permission-requests/${req.id}`, status: 200, body: req },
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: { requests: [], has_more: false, sort: 'created:asc' }
			}
		]);
		await page.goto(`/approvals/queue/permissions/${req.id}`);
		// the page is server-rendered: a click before hydration is lost, and the next `fill` then waits out its timeout
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expect(page.getByTestId('permission-request-detail')).toBeVisible();
		await expect(page.getByRole('button', { name: /^deny$/i })).toBeVisible();
		// can_approve is sent only by the queue, and the queue does not list it: no Approve.
		await expect(page.getByRole('button', { name: /^approve$/i })).toHaveCount(0);
	});

	test('cancel surfaces only on the requester own pending request', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		const myReq = makeRequest({ id: REQUEST_ID, requester_membership_id: TEST_MEMBERSHIP_ID });
		await registerMocks([
			// the box beside the request (and the approver queue the detail looks the request up in)
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: { requests: [myReq], has_more: false, sort: 'created:asc' }
			},
			{
				method: 'GET',
				path: `/api/v1/permission-requests/${myReq.id}`,
				status: 200,
				body: myReq
			},
			{
				method: 'POST',
				path: `/api/v1/permission-requests/${myReq.id}/cancel`,
				status: 200,
				body: { ...myReq, state: 'cancelled' }
			}
		]);
		await page.goto(`/approvals/mine/permissions/${myReq.id}`);
		// the page is server-rendered: a click before hydration is lost, and the next `fill` then waits out its timeout
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const detail = page.getByTestId('permission-request-detail');
		await expect(detail).toBeVisible();
		await expect(detail.getByRole('button', { name: /cancel request/i })).toBeVisible({
			timeout: 5000
		});
		// Approve/Deny hidden for the requester's own request
		await expect(detail.getByRole('button', { name: /^approve$/i })).toHaveCount(0);
		await expect(detail.getByRole('button', { name: /^deny$/i })).toHaveCount(0);
		// cancelling asks first, then Go answers the cancelled request
		await detail.getByRole('button', { name: /cancel request/i }).click();
		await page
			.getByRole('alertdialog')
			.getByRole('button', { name: /cancel request/i })
			.click();
		await expect(detail.getByText('Cancelled')).toBeVisible();
	});

	test('deny needs a reason; Go refusal of it is said on the reason field', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		const req = makeRequest({ requester_membership_id: ANOTHER_MEMBERSHIP, id: REQUEST_ID_ALT });
		await registerMocks([
			{ method: 'GET', path: `/api/v1/permission-requests/${req.id}`, status: 200, body: req },
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: { requests: [], has_more: false, sort: 'created:asc' }
			},
			{
				method: 'POST',
				path: `/api/v1/permission-requests/${req.id}/deny`,
				status: 422,
				body: {
					type: 'https://leadkart.api/errors/permission_request_invalid',
					title: 'Unprocessable Entity',
					status: 422,
					error: 'permission_request_invalid',
					errors: { decision_reason: ['invalid_characters'] }
				}
			}
		]);
		await page.goto(`/approvals/queue/permissions/${req.id}`);
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page
			.getByTestId('permission-request-detail')
			.getByRole('button', { name: /^deny$/i })
			.click();
		const dialog = page.getByRole('dialog', { name: 'Deny this request' });
		await dialog.getByRole('button', { name: /^deny$/i }).click();
		// the field's error, not its label "Reason (required)": no POST without a reason
		await expect(dialog.locator('[data-slot="field-error"]')).toContainText(/required/i);
		await dialog.getByLabel('Reason (required)').fill('Ask your manager first');
		await dialog.getByRole('button', { name: /^deny$/i }).click();
		await expect(
			dialog.getByText('Remove line breaks, tabs and invisible characters.')
		).toBeVisible();
	});
});

test.describe('Permission requests — accessibility and fit', () => {
	test('the box with a request open has no critical or serious violations', async ({ page }) => {
		await resetMock();
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		const r = makeRequest();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: { requests: [r], has_more: false, sort: 'created:asc' }
			},
			{ method: 'GET', path: `/api/v1/permission-requests/${r.id}`, status: 200, body: r }
		]);
		await page.goto(`/approvals/mine/permissions/${r.id}`);
		await expect(page.getByTestId('permission-request-detail')).toBeVisible();
		await settleForScan(page);
		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
			.analyze();
		const blocking = results.violations.filter(
			(v) => v.impact === 'critical' || v.impact === 'serious'
		);
		expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
	});

	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await resetMock();
			await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
			const requests = Array.from({ length: 30 }, (_, i) =>
				makeRequest({ id: `00000000-0000-4000-8000-0000000002${String(i).padStart(2, '0')}` })
			);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/permission-requests',
					status: 200,
					body: { requests, has_more: false, sort: 'created:asc' }
				},
				{
					method: 'GET',
					path: `/api/v1/permission-requests/${requests[0].id}`,
					status: 200,
					body: requests[0]
				}
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await page.goto(`/approvals/mine/permissions/${requests[0].id}`);
			await screen.expectScreen(page, page.getByTestId('permission-request-detail'));
		});
	}
});
