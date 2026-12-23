import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { listMockCalls, resetMock, registerMocks, registerMock } from './helpers/mock';
import { holdingsReads, memberReads } from './helpers/member-reads';
import { fakeHandoverPreview } from '../support/fake/playwright';
import { fakeUserDto, TEST_TENANT_ID, TEST_MEMBERSHIP_ID } from './helpers/fake-jwt';

/**
 * Tenant user management e2e — /settings/users
 *
 *   Positive:
 *     Empty state renders + Add member opens drawer
 *     Existing members render in the table
 *     Create user happy path
 *
 *   Negative:
 *     Create user with weak password: per-field error
 *     Create user with duplicate email: server 409 surfaces in banner
 *     List 500: surfaces as table error state
 *
 *   Tier:
 *     Operator without identity.users.view: redirected to /home
 */

const OTHER_USER = fakeUserDto({
	membership_id: '00000000-0000-4000-8000-00000000010d',
	person_id: '00000000-0000-4000-8000-00000000010e',
	tenant_id: TEST_TENANT_ID,
	email: 'alice@acme.test',
	first_name: 'Alice',
	last_name: 'Anderson',
	designation: 'Sales Lead',
	department: 'Sales'
});

async function signInAsTenantAdmin(page: Page) {
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: [
			'tenant.admin',
			'identity.users.view',
			'identity.users.manage',
			'identity.roles.view'
		]
	});
	await registerMock({
		method: 'GET',
		path: '/api/v1/roles',
		status: 200,
		body: { has_more: false, roles: [] }
	});
}

test.describe('Tenant user management — positive', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('empty state + Add member opens the drawer', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: { users: [], has_more: false }
		});
		await page.goto('/settings/users');

		await expect(
			page.locator('#main-content').getByRole('heading', { level: 1, name: 'Team' })
		).toBeVisible();
		await expect(page.getByText(/no team members yet/i)).toBeVisible();
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		// Header button. Use first() — EmptyState also renders an "Add member"
		// CTA that resolves to the same target.
		await page
			.locator('#main-content')
			.getByRole('button', { name: /add member/i })
			.first()
			.click();
		await expect(page.getByRole('heading', { name: /add team member/i })).toBeVisible();
	});

	test('mark as left: Go answers the member as GET returns it -> success toast and dialog closes', async ({
		page
	}) => {
		await signInAsTenantAdmin(page);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [OTHER_USER], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/users/${OTHER_USER.membership_id}`,
				status: 200,
				body: OTHER_USER
			},
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: OTHER_USER.membership_id },
				status: 200,
				body: { users: [], has_more: false }
			},
			...memberReads(OTHER_USER.membership_id),
			...holdingsReads(OTHER_USER.membership_id, { leads: 0, tasks: 0 }),
			{
				method: 'GET',
				path: `/api/v1/users/${OTHER_USER.membership_id}/handover-previews`,
				status: 200,
				body: fakeHandoverPreview({
					direct_reports: 0,
					pending_requests_raised: 0,
					requests_waiting_on_them: 0,
					auto_candidates: 0
				})
			},
			{
				method: 'POST',
				path: `/api/v1/users/${OTHER_USER.membership_id}/departures`,
				status: 200,
				body: { ...OTHER_USER, status: 'left' }
			}
		]);
		await page.goto('/settings/users');
		// the member opens beside the list; its footer carries Mark as left
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		await page.getByRole('button', { name: /^mark as left$/i }).click();
		await page.getByLabel(/reason/i).fill('Left the company');
		// the deactivation is a form dialog (it asks where their work goes)
		await page
			.getByRole('dialog')
			.getByRole('button', { name: /^mark as left$/i })
			.click();
		await expect(page.getByText(/member marked as left/i)).toBeVisible({ timeout: 5000 });
		await expect(page.getByRole('dialog')).toHaveCount(0);
	});

	test('existing members render as rows: name and work line', async ({ page }) => {
		await signInAsTenantAdmin(page);
		// Two members: the caller (TEST_MEMBERSHIP_ID, via signIn helper) plus alice
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: {
				users: [
					OTHER_USER,
					fakeUserDto({
						membership_id: TEST_MEMBERSHIP_ID,
						first_name: 'Test',
						last_name: 'User',
						email: 'test@example.com'
					})
				],
				has_more: false
			}
		});
		await page.goto('/settings/users');
		await expect(page.getByText('Alice Anderson')).toBeVisible();
		// the row's sub-line is the work line (designation, department); the email is on the member's page
		await expect(page.getByText('Sales Lead · Sales')).toBeVisible();
	});

	test('create member happy path: form → success → drawer closes', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
			{
				method: 'POST',
				path: '/api/v1/users',
				status: 201,
				body: fakeUserDto({
					person_id: '00000000-0000-4000-8000-00000000010f',
					membership_id: '00000000-0000-4000-8000-000000000110',
					email: 'newhire@acme.test',
					first_name: 'New',
					last_name: 'Hire'
				})
			}
		]);
		await page.goto('/settings/users');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page
			.locator('#main-content')
			.getByRole('button', { name: /add member/i })
			.first()
			.click();

		await page.getByLabel(/^email/i).fill('newhire@acme.test');
		await page.getByLabel(/first name/i).fill('New');
		await page.getByLabel(/last name/i).fill('Hire');
		await page.getByLabel(/initial password/i).fill('Sup3rSecret!');
		await page.getByRole('button', { name: /create user/i }).click();

		// Success alert appears in the drawer: the typed password is this company's login (a login is (company, email))
		await expect(
			page.getByText(
				'Member added. They sign in to your company with the temporary password you set.'
			)
		).toBeVisible({ timeout: 5000 });
	});
});

// lane OW: a member's mobile, set by an admin, is the number imported customers are assigned by
test.describe('Tenant user management — a member’s mobile', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	const openAddMember = async (page: Page) => {
		await page.goto('/settings/users');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page
			.locator('#main-content')
			.getByRole('button', { name: /add member/i })
			.first()
			.click();
		await page.getByLabel(/^email/i).fill('newhire@acme.test');
		await page.getByLabel(/first name/i).fill('New');
		await page.getByLabel(/last name/i).fill('Hire');
		await page.getByLabel(/initial password/i).fill('Sup3rSecret!');
	};

	test('Add member sends the mobile tidied to +91; another member’s number is said on the field', async ({
		page
	}) => {
		await signInAsTenantAdmin(page);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
			// last match wins: the refusal answers once, then the create
			{
				method: 'POST',
				path: '/api/v1/users',
				status: 201,
				body: { id: '00000000-0000-4000-8000-000000000110' }
			},
			{
				method: 'POST',
				path: '/api/v1/users',
				status: 409,
				times: 1,
				body: { error: 'mobile_taken', message: 'GO TEXT', errors: { mobile: ['mobile_taken'] } }
			}
		]);
		await openAddMember(page);
		const mobile = page.getByLabel(/^mobile/i);
		await expect(mobile).toHaveAttribute('type', 'tel');
		await mobile.fill('98765 00001');
		await page.getByRole('button', { name: /create user/i }).click();

		await expect(mobile).toHaveAttribute('aria-invalid', 'true');
		await expect(
			page.getByText('Another member of your team already has this mobile number.')
		).toBeVisible();
		await expect(page.getByText('GO TEXT')).toHaveCount(0);

		await mobile.fill('9876500002');
		await page.getByRole('button', { name: /create user/i }).click();
		await expect(page.getByText(/^Member added\. They sign in/)).toBeVisible();
		const posts = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path === '/api/v1/users'
		);
		expect(posts.map((c) => JSON.parse(c.body).mobile)).toEqual(['+919876500001', '+919876500002']);
	});

	test('the member pane shows the mobile; an admin changes it, the rest of the profile as read', async ({
		page
	}) => {
		const member = { ...OTHER_USER, mobile: '+919876500001', status_message: 'On leave' };
		await signInAsTenantAdmin(page);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [member], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/users/${member.membership_id}`, status: 200, body: member },
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: member.membership_id },
				status: 200,
				body: { users: [], has_more: false }
			},
			...memberReads(member.membership_id),
			{
				method: 'PATCH',
				path: `/api/v1/users/${member.membership_id}/profile`,
				status: 200,
				body: { ...member, mobile: '+919876500009' }
			}
		]);
		await page.goto('/settings/users');
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		const pane = page.getByTestId('member-detail');
		await expect(pane.getByTestId('member-mobile')).toHaveText('+91 98765 00001');

		await pane.getByRole('button', { name: 'Change mobile' }).click();
		const dialog = page.getByRole('dialog', { name: /mobile/i });
		await dialog.getByLabel('Mobile').fill('98765 00009');
		await dialog.getByRole('button', { name: 'Save mobile' }).click();
		await expect(page.getByText('Mobile saved')).toBeVisible();
		await expect(pane.getByTestId('member-mobile')).toHaveText('+91 98765 00009');

		const patch = (await listMockCalls()).find((c) => c.method === 'PATCH');
		expect(JSON.parse(patch!.body)).toEqual({
			designation: 'Sales Lead',
			department: 'Sales',
			status_message: 'On leave',
			mobile: '+919876500009'
		});
	});
});

test.describe('Tenant user management — negative', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('create with weak password: per-field error stops submission', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: { users: [], has_more: false }
		});
		await page.goto('/settings/users');
		// The button is server-rendered; clicking it before hydration is a no-op.
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page
			.locator('#main-content')
			.getByRole('button', { name: /add member/i })
			.first()
			.click();

		await page.getByLabel(/^email/i).fill('weak@acme.test');
		await page.getByLabel(/first name/i).fill('Weak');
		await page.getByLabel(/last name/i).fill('Pass');
		await page.getByLabel(/initial password/i).fill('short');
		await page.getByRole('button', { name: /create user/i }).click();

		// Zod schema rejects on submit: the password field is invalid and focus moves to it, so a
		// screen reader reads the field with its error (no Create call happens).
		const password = page.getByLabel(/initial password/i);
		await expect(password).toHaveAttribute('aria-invalid', 'true', { timeout: 3000 });
		await expect(password).toBeFocused();
	});

	test('duplicate email: server 409 surfaces in form banner', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
			{
				method: 'POST',
				path: '/api/v1/users',
				status: 409,
				body: {
					error: 'user_already_member',
					message: 'A membership already exists for this email in this tenant'
				}
			}
		]);
		await page.goto('/settings/users');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page
			.locator('#main-content')
			.getByRole('button', { name: /add member/i })
			.first()
			.click();

		await page.getByLabel(/^email/i).fill('alice@acme.test');
		await page.getByLabel(/first name/i).fill('Alice');
		await page.getByLabel(/last name/i).fill('Dup');
		await page.getByLabel(/initial password/i).fill('Sup3rSecret!');
		await page.getByRole('button', { name: /create user/i }).click();

		// Error banner: the fixed line of the code (errors.code.user_already_member), never Go's own text
		await expect(page.getByText(/already a member of this company/i).first()).toBeVisible({
			timeout: 5000
		});
		await expect(page.getByText(/membership.*exists/i)).toHaveCount(0);
	});

	test('list 500: surfaces the typed error in the list pane', async ({ page }) => {
		await signInAsTenantAdmin(page);
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 500,
			body: { error: 'internal_error', message: 'user list lookup failed' }
		});
		await page.goto('/settings/users');
		// the list pane surfaces the typed ServerError copy via the shared describer; server
		// message strings are not rendered (CLAUDE.md rule 12).
		await expect(page.getByText(/something went wrong on our side/i).first()).toBeVisible({
			timeout: 5000
		});
	});
});
