import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, type MockFixture } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeUserDto, TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { memberReads, NO_LEAVER_REPORTS } from './helpers/member-reads';
import {
	fake,
	fakeEmailChangeRequest,
	fakePerson,
	fakeSearchPersonHit
} from '../support/fake/playwright.ts';
import {
	ReactivateUserResponse,
	SearchResponse,
	TemporaryPasswordResponse
} from '../../src/lib/api/generated/openapi-zod';

/**
 * Account recovery without email (ADR 0078). LeadKart sends no email, so an address changes by an approved request
 * or an admin's edit, and a forgotten password is reset by an admin who reads out a one-time temporary password.
 *
 *   Account → Security:  Request email change, the waiting request and who decides it, Withdraw
 *   Approvals:           the Email changes box: Approve, Deny with a reason
 *   Team:                Change email; Reset password shows the temporary password once and drops it
 *   People (staff):      the person's Change email / Reset password; the queue of requests only staff can decide
 *
 * Every fixture is a Go contract answer (the mock refuses one Go could not send).
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000008${String(n).padStart(2, '0')}`;
const REQUEST_ID = U(1);

const request = (over: Record<string, unknown> = {}) =>
	fakeEmailChangeRequest({
		id: REQUEST_ID,
		tenant_id: TEST_TENANT_ID,
		requester_membership_id: TEST_MEMBERSHIP_ID,
		current_email: 'asha@sunrisepharma.in',
		new_email: 'asha.rao@sunrisepharma.in',
		reason: 'My surname changed',
		approver: 'company',
		state: 'pending',
		...over
	});

const bodyOf = async (method: string, pathEnd: string) => {
	const call = (await listMockCalls()).filter(
		(c) => c.method === method && c.path.endsWith(pathEnd)
	);
	return call.length ? JSON.parse(call.at(-1)!.body || '{}') : undefined;
};

async function open(page: Page, path: string) {
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Account → Security: the member asks for an email change', () => {
	test.beforeEach(async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user' });
	});

	test('sends the request and says who decides it', async ({ page }) => {
		const waiting = request();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/email-change-requests',
				status: 200,
				body: { requests: [], has_more: false }
			},
			{ method: 'POST', path: '/api/v1/email-change-requests', status: 201, body: waiting }
		]);
		await open(page, '/settings/account/security');
		await page.getByRole('button', { name: 'Request email change' }).click();
		await page.getByLabel('New email').fill('asha.rao@sunrisepharma.in');
		await page.getByLabel('Why do you need it changed?').fill('My surname changed');
		await page.getByRole('button', { name: 'Send request' }).click();
		await expect
			.poll(() => bodyOf('POST', '/api/v1/email-change-requests'))
			.toEqual({
				new_email: 'asha.rao@sunrisepharma.in',
				reason: 'My surname changed'
			});
	});

	test('a 429 on the request says how long to wait', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/email-change-requests',
				status: 200,
				body: { requests: [], has_more: false }
			},
			{
				method: 'POST',
				path: '/api/v1/email-change-requests',
				status: 429,
				body: { error: 'rate_limited' },
				headers: { 'retry-after': '52' }
			}
		]);
		await open(page, '/settings/account/security');
		await page.getByRole('button', { name: 'Request email change' }).click();
		await page.getByLabel('New email').fill('asha.rao@sunrisepharma.in');
		await page.getByLabel('Why do you need it changed?').fill('My surname changed');
		await page.getByRole('button', { name: 'Send request' }).click();
		await expect(page.getByRole('dialog').getByRole('alert')).toContainText('52 seconds');
	});

	test('shows the waiting request, who decides it, and withdraws it', async ({ page }) => {
		const waiting = request();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/email-change-requests',
				status: 200,
				body: { requests: [waiting], has_more: false }
			},
			{
				method: 'POST',
				path: `/api/v1/email-change-requests/${REQUEST_ID}/cancel`,
				status: 200,
				body: { ...waiting, state: 'cancelled', cancel_cause: 'withdrawn' }
			}
		]);
		await open(page, '/settings/account/security');
		const pending = page.getByTestId('email-change-pending');
		await expect(pending).toContainText('asha.rao@sunrisepharma.in');
		await expect(pending).toContainText('your company admin');
		await page.getByRole('button', { name: 'Withdraw request' }).click();
		await expect
			.poll(async () =>
				(await listMockCalls()).some(
					(c) => c.path === `/api/v1/email-change-requests/${REQUEST_ID}/cancel`
				)
			)
			.toBe(true);
	});

	test('under an impersonation session the email card is not offered', async ({ page }) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			impersonation: { session_id: U(90), tenant_display_name: 'Sunrise Pharma' }
		});
		await open(page, '/settings/account/security');
		await expect(page.getByRole('heading', { name: 'Change password' }).first()).toBeVisible();
		await expect(page.getByTestId('email-change-panel')).toHaveCount(0);
	});
});

test.describe('Approvals: Email changes', () => {
	test.beforeEach(async ({ page }) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['identity.users.update', 'identity.users.view']
		});
	});

	const queue = (over: Record<string, unknown> = {}) =>
		request({ requester_membership_id: U(7), ...over });

	test('the approver opens a request and approves it', async ({ page }) => {
		const waiting = queue();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/email-change-requests',
				status: 200,
				body: { requests: [waiting], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/email-change-requests/${REQUEST_ID}`,
				status: 200,
				body: waiting
			},
			{
				method: 'POST',
				path: `/api/v1/email-change-requests/${REQUEST_ID}/approve`,
				status: 200,
				body: { ...waiting, state: 'approved', decided_by_staff: false }
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: U(7), display_name: 'Ravi Kumar', status: 'active' }] }
			}
		]);
		await open(page, `/approvals/queue/email-changes/${REQUEST_ID}`);
		const detail = page.getByTestId('email-change-detail');
		await expect(detail).toContainText('asha.rao@sunrisepharma.in');
		await expect(detail).toContainText('My surname changed');
		await page.getByRole('button', { name: 'Approve' }).click();
		await expect
			.poll(async () =>
				(await listMockCalls()).some(
					(c) => c.path === `/api/v1/email-change-requests/${REQUEST_ID}/approve`
				)
			)
			.toBe(true);
	});

	test('a decision answered 404 closes the pane, re-reads the queue and says so neutrally', async ({
		page
	}) => {
		const waiting = queue();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/email-change-requests',
				status: 200,
				body: { requests: [waiting], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/email-change-requests/${REQUEST_ID}`,
				status: 200,
				body: waiting
			},
			{
				method: 'POST',
				path: `/api/v1/email-change-requests/${REQUEST_ID}/approve`,
				status: 404,
				body: { error: 'email_change_request_not_found' }
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: U(7), display_name: 'Ravi Kumar', status: 'active' }] }
			}
		]);
		await open(page, `/approvals/queue/email-changes/${REQUEST_ID}`);
		await expect(page.getByTestId('email-change-detail')).toBeVisible();
		const listReads = async () =>
			(await listMockCalls()).filter(
				(c) => c.method === 'GET' && c.path === '/api/v1/email-change-requests'
			).length;
		const before = await listReads();
		await page.getByRole('button', { name: 'Approve' }).click();
		await expect(page.getByText('That request is no longer in your queue.')).toBeVisible();
		await expect(page.getByTestId('email-change-detail')).toHaveCount(0);
		await expect(page).toHaveURL(/\/approvals\/queue\/email-changes$/);
		await expect.poll(listReads).toBeGreaterThan(before);
	});

	// re-review 2 RR2-M5: a request moves to `approver: platform` when its requester is made an owner or a super-admin;
	// the company's deciders then get 404 on every route, the open pane included (Deny here, Approve above)
	test('a request moved to LeadKart staff: the company decider’s Deny is a 404, the pane closes calmly', async ({
		page
	}) => {
		const waiting = queue();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/email-change-requests',
				status: 200,
				body: { requests: [waiting], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/email-change-requests/${REQUEST_ID}`,
				status: 200,
				body: waiting
			},
			{
				method: 'POST',
				path: `/api/v1/email-change-requests/${REQUEST_ID}/deny`,
				status: 404,
				body: { error: 'email_change_request_not_found' }
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: U(7), display_name: 'Ravi Kumar', status: 'active' }] }
			}
		]);
		await open(page, `/approvals/queue/email-changes/${REQUEST_ID}`);
		await expect(page.getByTestId('email-change-detail')).toBeVisible();
		// the queue now answers without it (the company no longer decides it)
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/email-change-requests',
				status: 200,
				body: { requests: [], has_more: false }
			}
		]);
		await page.getByRole('button', { name: 'Deny' }).click();
		await page.getByLabel('Why is it denied?').fill('Use your work address');
		await page.getByRole('button', { name: 'Deny', exact: true }).last().click();
		await expect(page.getByText('That request is no longer in your queue.')).toBeVisible();
		await expect(page.getByTestId('email-change-detail')).toHaveCount(0);
	});

	test('Deny asks for a reason and sends it', async ({ page }) => {
		const waiting = queue();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/email-change-requests',
				status: 200,
				body: { requests: [waiting], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/email-change-requests/${REQUEST_ID}`,
				status: 200,
				body: waiting
			},
			{
				method: 'POST',
				path: `/api/v1/email-change-requests/${REQUEST_ID}/deny`,
				status: 200,
				body: { ...waiting, state: 'denied', decision_reason: 'Use your work address' }
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: U(7), display_name: 'Ravi Kumar', status: 'active' }] }
			}
		]);
		await open(page, `/approvals/queue/email-changes/${REQUEST_ID}`);
		await page.getByRole('button', { name: 'Deny' }).click();
		await page.getByLabel('Why is it denied?').fill('Use your work address');
		await page.getByRole('button', { name: 'Deny', exact: true }).last().click();
		await expect
			.poll(() => bodyOf('POST', `/api/v1/email-change-requests/${REQUEST_ID}/deny`))
			.toEqual({ decision_reason: 'Use your work address' });
	});
});

test.describe('Team: an admin recovers a member’s account', () => {
	const PERMISSIONS = [
		'tenant.admin',
		'identity.users.view',
		'identity.users.update',
		'identity.roles.view'
	];
	const meera = fakeUserDto({
		membership_id: U(10),
		person_id: U(60),
		tenant_id: TEST_TENANT_ID,
		email: 'meera@sunrisepharma.in',
		first_name: 'Meera',
		last_name: 'Iyer',
		status: 'active'
	});

	async function openMeera(page: Page) {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
		await registerMocks([
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
			NO_LEAVER_REPORTS,
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: {
					users: [meera],
					has_more: false,
					status_counts: { active: 1, inactive: 0, left: 0 }
				}
			},
			{ method: 'GET', path: `/api/v1/users/${meera.membership_id}`, status: 200, body: meera },
			...memberReads(meera.membership_id),
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: meera.membership_id },
				status: 200,
				body: { users: [], has_more: false }
			}
		]);
		await open(page, '/settings/users');
		await page.getByRole('button', { name: /Meera Iyer/ }).click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
	}

	test('Reset password shows the temporary password once, by phone, and drops it on close', async ({
		page
	}) => {
		const answer = fake(TemporaryPasswordResponse, {
			temporary_password: 'Brisk-Maple-Quartz-4821'
		});
		await openMeera(page);
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/users/${meera.membership_id}/password-resets`,
				status: 201,
				body: answer,
				headers: { 'cache-control': 'no-store' }
			}
		]);
		await page.getByRole('button', { name: 'Reset password' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Reset password' }).click();
		const secret = page.getByTestId('temporary-password');
		await expect(secret).toHaveText('Brisk-Maple-Quartz-4821');
		await expect(page.getByRole('dialog')).toContainText('by phone');
		await expect(page.getByRole('dialog')).toContainText('24 hours');
		await expect(page.getByRole('button', { name: 'Copy temporary password' })).toBeVisible();
		// the member is not in the URL and the secret is in no storage
		expect(page.url()).not.toContain(meera.membership_id);
		const stored = await page.evaluate(() =>
			JSON.stringify({ ...localStorage, ...sessionStorage, cookie: document.cookie })
		);
		expect(stored).not.toContain('Brisk-Maple-Quartz-4821');
		await page.getByRole('button', { name: 'Done' }).click();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await page.getByRole('button', { name: 'Reset password' }).click();
		await expect(page.getByText('Brisk-Maple-Quartz-4821')).toHaveCount(0);
	});

	test('Reset password says Go’s refusal in the dialog', async ({ page }) => {
		await openMeera(page);
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/users/${meera.membership_id}/password-resets`,
				status: 403,
				body: { error: 'insufficient_rank' }
			}
		]);
		await page.getByRole('button', { name: 'Reset password' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Reset password' }).click();
		await expect(page.getByRole('dialog').getByRole('alert')).toContainText('below your own level');
		await expect(page.getByTestId('temporary-password')).toHaveCount(0);
	});

	test.describe('the codes of Go’s fix wave are said in the dialog', () => {
		test.describe.configure({ mode: 'parallel' });
		for (const [status, code, said] of [
			[403, 'admin_tier_required', 'Only the Company Owner and Administrators'],
			[403, 'staff_authority_required', 'Only LeadKart staff can do this for this person'],
			[409, 'person_memberships_changing', 'Try again in a moment'],
			[409, 'member_roles_inconsistent', 'Try again in a moment']
		] as const) {
			test(`Reset password: ${status} ${code}`, async ({ page }) => {
				await openMeera(page);
				await registerMocks([
					{
						method: 'POST',
						path: `/api/v1/users/${meera.membership_id}/password-resets`,
						status,
						body: { error: code }
					}
				]);
				await page.getByRole('button', { name: 'Reset password' }).click();
				await page.getByRole('dialog').getByRole('button', { name: 'Reset password' }).click();
				await expect(page.getByRole('dialog').getByRole('alert')).toContainText(said);
				await expect(page.getByTestId('temporary-password')).toHaveCount(0);
			});
		}

		test('Change email: 429 says how long to wait', async ({ page }) => {
			await openMeera(page);
			await registerMocks([
				{
					method: 'PUT',
					path: `/api/v1/users/${meera.membership_id}/email`,
					status: 429,
					body: { error: 'rate_limited' },
					headers: { 'retry-after': '37' }
				}
			]);
			await page.getByRole('button', { name: 'Change email' }).click();
			await page.getByLabel('New email').fill('meera.iyer@sunrisepharma.in');
			await page.getByRole('dialog').getByRole('button', { name: 'Change email' }).click();
			await expect(page.getByRole('dialog').getByRole('alert')).toContainText('37 seconds');
		});
	});

	test('Change email sends the new address', async ({ page }) => {
		await openMeera(page);
		await registerMocks([
			{
				method: 'PUT',
				path: `/api/v1/users/${meera.membership_id}/email`,
				status: 200,
				body: { ...meera, email: 'meera.iyer@sunrisepharma.in' }
			}
		]);
		await page.getByRole('button', { name: 'Change email' }).click();
		await page.getByLabel('New email').fill('meera.iyer@sunrisepharma.in');
		await page.getByRole('dialog').getByRole('button', { name: 'Change email' }).click();
		await expect
			.poll(() => bodyOf('PUT', `/api/v1/users/${meera.membership_id}/email`))
			.toEqual({ email: 'meera.iyer@sunrisepharma.in' });
	});

	test('Change email shows a taken address on the form', async ({ page }) => {
		await openMeera(page);
		await registerMocks([
			{
				method: 'PUT',
				path: `/api/v1/users/${meera.membership_id}/email`,
				status: 409,
				body: { error: 'email_taken', message: 'That address is taken.' }
			}
		]);
		await page.getByRole('button', { name: 'Change email' }).click();
		await page.getByLabel('New email').fill('taken@sunrisepharma.in');
		await page.getByRole('dialog').getByRole('button', { name: 'Change email' }).click();
		await expect(page.getByRole('dialog').getByRole('alert')).toContainText('already in use');
	});
});

// Re-review 2 (BFF 5l): reactivation issues a fresh temporary password, shown in the reset's dialog
test.describe('Team: an admin brings a leaver back', () => {
	test.describe.configure({ mode: 'parallel' });
	const leaver = fakeUserDto({
		membership_id: U(20),
		person_id: U(61),
		tenant_id: TEST_TENANT_ID,
		email: 'dev@sunrisepharma.in',
		first_name: 'Dev',
		last_name: 'Nair',
		status: 'left'
	});
	const REACTIVATE = `/api/v1/users/${leaver.membership_id}/reactivate`;

	async function openLeaver(page: Page, permissions: string[]) {
		await signInAsTier(page, { tier: 'tenant-admin', permissions });
		await registerMocks([
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
			NO_LEAVER_REPORTS,
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: {
					users: [leaver],
					has_more: false,
					status_counts: { active: 0, inactive: 0, left: 1 }
				}
			},
			{ method: 'GET', path: `/api/v1/users/${leaver.membership_id}`, status: 200, body: leaver },
			...memberReads(leaver.membership_id),
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: leaver.membership_id },
				status: 200,
				body: { users: [], has_more: false }
			}
		]);
		await open(page, '/settings/users?status=left');
		await page.getByRole('button', { name: /Dev Nair/ }).click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
	}
	const ADMIN = [
		'tenant.admin',
		'identity.users.view',
		'identity.users.update',
		'identity.users.reactivate',
		'identity.roles.view'
	];

	test('shows the temporary password once, re-reads the member and says nothing in a toast', async ({
		page
	}) => {
		await openLeaver(page, ADMIN);
		await registerMocks([
			{
				method: 'POST',
				path: REACTIVATE,
				status: 201,
				body: fake(ReactivateUserResponse, { temporary_password: 'Calm-Otter-Quartz-7305' }),
				headers: { 'cache-control': 'no-store' }
			},
			// from now on Go reads the member as active
			{
				method: 'GET',
				path: `/api/v1/users/${leaver.membership_id}`,
				status: 200,
				body: { ...leaver, status: 'active' }
			}
		]);
		await page.getByTestId('member-detail').getByRole('button', { name: 'Reactivate' }).click();
		const dialog = page.getByRole('dialog');
		await expect(dialog).toContainText('Reactivate Dev Nair');
		await dialog.getByRole('button', { name: 'Reactivate' }).click();
		await expect(page.getByTestId('temporary-password')).toHaveText('Calm-Otter-Quartz-7305');
		await expect(dialog).toContainText('by phone');
		await expect(dialog).toContainText('24 hours');
		// the member behind the dialog is read again (active), the password stays until Done
		await expect(
			page.getByTestId('member-detail').getByText('Active', { exact: true })
		).toBeVisible();
		await expect(page.getByTestId('temporary-password')).toBeVisible();
		await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
		expect(page.url()).not.toContain(leaver.membership_id);
		const stored = await page.evaluate(() =>
			JSON.stringify({ ...localStorage, ...sessionStorage, cookie: document.cookie })
		);
		expect(stored).not.toContain('Calm-Otter-Quartz-7305');
		await page.getByRole('button', { name: 'Done' }).click();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await expect(page.getByText('Calm-Otter-Quartz-7305')).toHaveCount(0);
		// the call is the plain POST: no body, and no command id is sent
		const call = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path === REACTIVATE
		);
		expect(call).toHaveLength(1);
		expect(JSON.parse(call[0]!.body)).toEqual({});
		expect(call[0]!['x-command-id']).toBeNull();
	});

	for (const [status, code, said, retryAfter] of [
		[409, 'user_not_left', 'This member is switched off. Activate them instead.', undefined],
		[409, 'person_memberships_changing', 'Try again in a moment', undefined],
		[403, 'staff_authority_required', 'Only LeadKart staff can do this for this person', undefined],
		[403, 'admin_tier_required', 'Only the Company Owner and Administrators', undefined],
		[403, 'impersonation_not_allowed', 'Not available during an impersonation session', undefined],
		[429, 'rate_limited', 'Try again in 240 seconds', '240'],
		[503, 'service_busy', 'The service is busy', undefined]
	] as const) {
		test(`${status} ${code} is said in the dialog`, async ({ page }) => {
			await openLeaver(page, ADMIN);
			await registerMocks([
				{
					method: 'POST',
					path: REACTIVATE,
					status,
					body: { error: code },
					...(retryAfter && { headers: { 'retry-after': retryAfter } })
				}
			]);
			await page.getByTestId('member-detail').getByRole('button', { name: 'Reactivate' }).click();
			await page.getByRole('dialog').getByRole('button', { name: 'Reactivate' }).click();
			await expect(page.getByRole('dialog').getByRole('alert')).toContainText(said);
			await expect(page.getByTestId('temporary-password')).toHaveCount(0);
		});
	}

	test('409 user_already_active re-reads the member, closes the dialog and says so calmly', async ({
		page
	}) => {
		await openLeaver(page, ADMIN);
		await registerMocks([
			{ method: 'POST', path: REACTIVATE, status: 409, body: { error: 'user_already_active' } },
			{
				method: 'GET',
				path: `/api/v1/users/${leaver.membership_id}`,
				status: 200,
				body: { ...leaver, status: 'active' }
			}
		]);
		await page.getByTestId('member-detail').getByRole('button', { name: 'Reactivate' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Reactivate' }).click();
		await expect(page.getByText('This member is already active.')).toBeVisible();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await expect(
			page.getByTestId('member-detail').getByText('Active', { exact: true })
		).toBeVisible();
	});

	// the gate itself (users.update, the Administrator tier, rank, owners) is unit-tested in member-detail.test.ts: the
	// tenant-admin tier here already carries `tenant.admin`, which satisfies every company permission
});

test.describe('People (LeadKart staff)', () => {
	const PERSON = fakePerson({
		id: U(40),
		email: 'alice@acme.test',
		first_name: 'Alice',
		last_name: 'Anderson',
		status: 'active',
		is_globally_suspended: false
	});

	async function openPerson(page: Page, memberships: unknown[] = []) {
		await signInAsTier(page, {
			tier: 'platform-super',
			permissions: ['platform.users.view', 'platform.users.manage']
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/search',
				status: 200,
				body: fake(SearchResponse, {
					persons: [
						fakeSearchPersonHit({
							id: PERSON.id,
							email: PERSON.email,
							first_name: 'Alice',
							last_name: 'Anderson'
						})
					],
					tenants: [],
					has_partial: false
				})
			},
			{ method: 'GET', path: `/api/v1/platform/persons/${PERSON.id}`, status: 200, body: PERSON },
			{
				method: 'GET',
				path: `/api/v1/platform/persons/${PERSON.id}/memberships`,
				status: 200,
				body: { has_more: false, memberships }
			}
		]);
		await open(page, '/operator/persons');
		await page.getByRole('searchbox', { name: /search people/i }).fill('ali');
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		await expect(page.getByTestId('person-detail')).toBeVisible();
	}

	test('Reset password uses the platform route and shows the password once', async ({ page }) => {
		// the reset is held while the person has no current company (T15 fix round 1): one is listed
		await openPerson(page, [fakeUserDto({ person_id: PERSON.id, status: 'active' })]);
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/platform/persons/${PERSON.id}/password-resets`,
				status: 201,
				body: fake(TemporaryPasswordResponse, { temporary_password: 'Calm-Otter-Basil-9027' })
			}
		]);
		await page.getByRole('button', { name: 'Reset password' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Reset password' }).click();
		await expect(page.getByTestId('temporary-password')).toHaveText('Calm-Otter-Basil-9027');
		expect(page.url()).not.toContain(PERSON.id);
	});

	// a login is (company, email) (ADR 0079 amendment, 2026-12-09): the reset lists the person's current companies, all
	// ticked, and sets the temporary password on the ticked ones only; a company they left is not one
	test('Reset password lists the person’s companies, all ticked, and resets the ticked ones', async ({
		page
	}) => {
		const ACME = U(41);
		const BETA = U(42);
		await openPerson(page, [
			fakeUserDto({
				membership_id: ACME,
				person_id: PERSON.id,
				status: 'active',
				tenant_display_name: 'Acme Pharma'
			}),
			fakeUserDto({
				membership_id: BETA,
				person_id: PERSON.id,
				status: 'inactive',
				tenant_display_name: 'Beta Labs'
			}),
			fakeUserDto({
				membership_id: U(43),
				person_id: PERSON.id,
				status: 'left',
				tenant_display_name: 'Gamma Remedies'
			})
		]);
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/platform/persons/${PERSON.id}/password-resets`,
				status: 201,
				body: fake(TemporaryPasswordResponse, { temporary_password: 'Calm-Otter-Basil-9027' })
			}
		]);
		await page.getByRole('button', { name: 'Reset password' }).click();
		const dialog = page.getByRole('dialog');
		await expect(dialog.getByRole('checkbox', { name: 'Acme Pharma' })).toBeChecked();
		await expect(dialog.getByRole('checkbox', { name: 'Beta Labs' })).toBeChecked();
		await expect(dialog.getByRole('checkbox', { name: 'Gamma Remedies' })).toHaveCount(0);
		await dialog.getByRole('checkbox', { name: 'Beta Labs' }).click();
		await dialog.getByRole('button', { name: 'Reset password' }).click();
		await expect(page.getByTestId('temporary-password')).toHaveText('Calm-Otter-Basil-9027');
		await expect
			.poll(() => bodyOf('POST', `/api/v1/platform/persons/${PERSON.id}/password-resets`))
			.toEqual({ membership_ids: [ACME] });
	});

	test('Change email uses the platform route', async ({ page }) => {
		await openPerson(page);
		await registerMocks([
			{
				method: 'PUT',
				path: `/api/v1/platform/persons/${PERSON.id}/email`,
				status: 200,
				body: { ...PERSON, email: 'alice@acme.example' }
			}
		]);
		await page.getByRole('button', { name: 'Change email' }).click();
		await page.getByLabel('New email').fill('alice@acme.example');
		await page.getByRole('dialog').getByRole('button', { name: 'Change email' }).click();
		await expect
			.poll(() => bodyOf('PUT', `/api/v1/platform/persons/${PERSON.id}/email`))
			.toEqual({ email: 'alice@acme.example' });
	});

	test('Change email says how long to wait when Go rate-limits it (429 Retry-After)', async ({
		page
	}) => {
		await openPerson(page);
		await registerMocks([
			{
				method: 'PUT',
				path: `/api/v1/platform/persons/${PERSON.id}/email`,
				status: 429,
				body: { error: 'rate_limited' },
				headers: { 'retry-after': '41' }
			}
		]);
		await page.getByRole('button', { name: 'Change email' }).click();
		await page.getByLabel('New email').fill('alice@acme.example');
		await page.getByRole('dialog').getByRole('button', { name: 'Change email' }).click();
		await expect(page.getByRole('dialog').getByRole('alert')).toContainText('41 seconds');
	});

	test.describe('the staff queue of email-change requests', () => {
		const waiting = () =>
			request({
				requester_membership_id: U(8),
				approver: 'platform',
				new_email: 'owner@acme.example'
			});
		const signInStaff = (page: Page) =>
			signInAsTier(page, {
				tier: 'platform-super',
				permissions: ['platform.users.view', 'platform.users.manage']
			});
		const listOf = (requests: unknown[], query?: Record<string, string>): MockFixture => ({
			method: 'GET',
			path: '/api/v1/platform/email-change-requests',
			...(query ? { query } : {}),
			status: 200,
			body: { requests, has_more: false }
		});

		test('lists every pending request, a request is a link, and staff approve one', async ({
			page
		}) => {
			const pending = waiting();
			await signInStaff(page);
			await registerMocks([
				listOf([pending]),
				{
					method: 'POST',
					path: `/api/v1/platform/email-change-requests/${REQUEST_ID}/approve`,
					status: 200,
					body: { ...pending, state: 'approved', decided_by_staff: true }
				}
			]);
			await open(page, '/operator/persons');
			await page
				.getByRole('navigation', { name: 'People views' })
				.getByRole('link', { name: 'Email changes' })
				.click();
			await expect(page).toHaveURL(/\/operator\/email-change-requests$/);
			await page.getByRole('link', { name: /owner@acme\.example/ }).click();
			await expect(page.getByTestId('email-change-detail')).toContainText('owner@acme.example');
			// a request is a business record: its id may stand in the URL
			await expect(page).toHaveURL(new RegExp(`/operator/email-change-requests/${REQUEST_ID}$`));
			await page.getByRole('button', { name: 'Approve' }).click();
			await expect
				.poll(async () =>
					(await listMockCalls()).some(
						(c) => c.path === `/api/v1/platform/email-change-requests/${REQUEST_ID}/approve`
					)
				)
				.toBe(true);
		});

		test('Go’s notification link opens the request', async ({ page }) => {
			await signInStaff(page);
			await registerMocks([listOf([waiting()])]);
			await open(page, `/operator/email-change-requests/${REQUEST_ID}`);
			await expect(page.getByTestId('email-change-detail')).toContainText('owner@acme.example');
		});

		test('a link to a request that is no longer waiting says so', async ({ page }) => {
			await signInStaff(page);
			await registerMocks([
				listOf([]),
				{
					method: 'GET',
					path: `/api/v1/platform/email-change-requests/${REQUEST_ID}`,
					status: 404,
					body: { error: 'email_change_request_not_found' }
				}
			]);
			await open(page, `/operator/email-change-requests/${REQUEST_ID}`);
			await expect(page.getByText('Not waiting any more')).toBeVisible();
		});

		test('a link to a request past the first page opens it by its id', async ({ page }) => {
			await signInStaff(page);
			// the queue (oldest first) does not hold it; Go reads it by id
			await registerMocks([
				listOf([]),
				{
					method: 'GET',
					path: `/api/v1/platform/email-change-requests/${REQUEST_ID}`,
					status: 200,
					body: waiting()
				}
			]);
			await open(page, `/operator/email-change-requests/${REQUEST_ID}`);
			await expect(page.getByTestId('email-change-detail')).toContainText('owner@acme.example');
		});

		test('a link Go refuses as malformed (400) says it is not waiting any more', async ({
			page
		}) => {
			await signInStaff(page);
			await registerMocks([
				listOf([]),
				{
					method: 'GET',
					path: `/api/v1/platform/email-change-requests/${REQUEST_ID}`,
					status: 400,
					body: { error: 'invalid_email_change_request_id' }
				}
			]);
			await open(page, `/operator/email-change-requests/${REQUEST_ID}`);
			await expect(page.getByText('Not waiting any more')).toBeVisible();
		});

		test('narrows to the ones only staff decide, or to the company approvers', async ({ page }) => {
			const staffOnly = waiting();
			const company = request({ id: U(2), approver: 'company', new_email: 'rep@acme.example' });
			await signInStaff(page);
			await registerMocks([
				listOf([staffOnly, company]),
				listOf([staffOnly], { approver: 'platform' }),
				listOf([company], { approver: 'company' })
			]);
			await open(page, '/operator/email-change-requests');
			const list = page.getByTestId('staff-email-changes-list');
			await expect(list).toContainText('owner@acme.example');
			await expect(list).toContainText('rep@acme.example');
			await page.getByRole('radio', { name: 'Staff only' }).click();
			await expect(list).not.toContainText('rep@acme.example');
			await page.getByRole('radio', { name: 'Company' }).click();
			await expect(list).not.toContainText('owner@acme.example');
			await expect(list).toContainText('rep@acme.example');
		});
	});
});
