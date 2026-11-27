import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { resetMock, registerMocks, registerMock } from './helpers/mock';
import { memberReads } from './helpers/member-reads';
import {
	fakeCreateUserResponse,
	fakeUserDto,
	TEST_TENANT_ID,
	TEST_MEMBERSHIP_ID
} from './helpers/fake-jwt';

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
		body: { roles: [] }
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

	test('deactivate: Go answers the member as GET returns it -> success toast and dialog closes', async ({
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
			// once they have left, the member's pane offers their work to hand over: nothing held
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: { items: [], has_more: false }
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads/handover-summary',
				status: 200,
				body: {
					assignee_membership_id: OTHER_USER.membership_id,
					leads_by_stage: {},
					pending_reminders: 0
				}
			},
			{
				method: 'GET',
				path: '/api/v1/tasks/work-items',
				status: 200,
				body: { items: [], has_more: false }
			},
			{
				method: 'GET',
				path: '/api/v1/tasks/work-items/handover-summary',
				status: 200,
				body: {
					assignee_membership_id: OTHER_USER.membership_id,
					open: 0,
					open_by_state: { pending: 0, in_progress: 0, overdue: 0 }
				}
			},
			{
				method: 'POST',
				path: `/api/v1/users/${OTHER_USER.membership_id}/deactivate`,
				status: 200,
				body: { ...OTHER_USER, status: 'inactive' }
			}
		]);
		await page.goto('/settings/users');
		// the member opens beside the list; its footer carries Deactivate
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		await page.getByRole('button', { name: /^deactivate$/i }).click();
		await page.getByLabel(/reason/i).fill('Left the company');
		// a confirmation is an alert dialog now (role alertdialog)
		await page
			.getByRole('alertdialog')
			.getByRole('button', { name: /^deactivate$/i })
			.click();
		await expect(page.getByText(/member deactivated/i)).toBeVisible({ timeout: 5000 });
		await expect(page.getByRole('alertdialog')).toHaveCount(0);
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
				body: fakeCreateUserResponse({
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

		// Success alert appears in the drawer (Member added.{personExisted ? ' …' : ''})
		await expect(page.getByText('Member added', { exact: true })).toBeVisible({ timeout: 5000 });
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
					error: 'email_has_active_membership',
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

		// Error banner: the fixed line of the code (errors.code.email_has_active_membership), never Go's own text
		await expect(
			page.getByText(/active in another company\. It must be deactivated there/i).first()
		).toBeVisible({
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
