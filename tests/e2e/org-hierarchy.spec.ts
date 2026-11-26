import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { registerMock, registerMocks, resetMock, listMockCalls } from './helpers/mock';
import { fakeTenantDto, fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';

/**
 * ADR 0076 in the web: the platform-access trail, a leaver's reports transfer and a leaver's lead handover.
 *
 *   Operator:  /operator/audit lists what staff did inside companies, with the reason they gave; a
 *              tenant-view operator without platform.audit.view is sent away.
 *   Team:      an inactive member who managed people offers "Move reports"; the dialog defaults to their own
 *              manager (no manager_id sent), names a report that could not move, and shows a 422 inline.
 *   Handover:  /settings/users/{id}/handover lists the leaver's leads and reassigns the ticked ones.
 *
 * The CRM routes are an unvalidated area of the fixture contract until the leads rebuild (Tasks 16-19); the
 * trail / transfer answers are checked against the generated contract (pinned to leadkart-go int/g4-staging).
 */

const ACME = fakeTenantDto({
	id: '00000000-0000-4000-8000-0000000000a1',
	slug: 'acme-pharma',
	display_name: 'Acme Pharma',
	legal_name: 'Acme Pharma Pvt Ltd'
});

const U = (n: number) => `00000000-0000-4000-8000-0000000002${String(n).padStart(2, '0')}`;
const BOSS = fakeUserDto({
	membership_id: U(1),
	person_id: U(11),
	tenant_id: TEST_TENANT_ID,
	email: 'boss@acme.test',
	first_name: 'Bina',
	last_name: 'Boss'
});
const LEAVER = fakeUserDto({
	membership_id: U(2),
	person_id: U(12),
	tenant_id: TEST_TENANT_ID,
	email: 'ravi@acme.test',
	first_name: 'Ravi',
	last_name: 'Kumar',
	status: 'inactive',
	reports_to: BOSS.membership_id
});
const SANA = fakeUserDto({
	membership_id: U(3),
	person_id: U(13),
	tenant_id: TEST_TENANT_ID,
	email: 'sana@acme.test',
	first_name: 'Sana',
	last_name: 'Shah',
	reports_to: LEAVER.membership_id
});
const MEERA = fakeUserDto({
	membership_id: U(4),
	person_id: U(14),
	tenant_id: TEST_TENANT_ID,
	email: 'meera@acme.test',
	first_name: 'Meera',
	last_name: 'Menon',
	reports_to: LEAVER.membership_id
});

test.describe('Platform access trail', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('lists who entered which company and why', async ({ page }) => {
		await signInAsTier(page, {
			tier: 'platform-staff',
			permissions: ['platform.audit.view', 'platform.tenants.view']
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/platform/tenants',
				status: 200,
				body: { tenants: [ACME] }
			},
			{
				method: 'GET',
				path: '/api/v1/platform/audit/access',
				status: 200,
				body: {
					entries: [
						{
							id: U(50),
							kind: 'write',
							operator_person_id: U(60),
							tenant_id: ACME.id,
							method: 'POST',
							route: 'POST /api/v1/users',
							status: 201,
							reason: 'Onboarding call 4411',
							occurred_at: '2026-11-26T09:00:00Z',
							duration_ms: 12
						}
					],
					has_more: false
				}
			}
		]);
		await page.goto('/operator/audit');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByRole('heading', { name: 'Platform access' })).toBeVisible();
		await expect(page.getByText('Acme Pharma').first()).toBeVisible();
		await expect(page.getByText('Onboarding call 4411')).toBeVisible();
		// the company is chosen by name and never reaches the URL bar
		expect(new URL(page.url()).search).toBe('');
	});

	test('an operator without platform.audit.view is sent away', async ({ page }) => {
		await signInAsTier(page, { tier: 'platform-staff', permissions: ['platform.tenants.view'] });
		await page.goto('/operator/audit');
		await expect(page).not.toHaveURL(/\/operator\/audit/);
	});
});

test.describe('A leaver who managed people', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	async function signInAsHr(page: Page) {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: [
				'tenant.admin',
				'identity.users.view',
				'identity.users.update',
				'identity.roles.view'
			]
		});
		await registerMocks([
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } },
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: {
					users: [BOSS, SANA, MEERA],
					has_more: false,
					status_counts: { active: 3, inactive: 1 }
				}
			}
		]);
	}

	async function openMoveReports(page: Page) {
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: {
				users: [LEAVER],
				has_more: false,
				status_counts: { active: 3, inactive: 1 }
			}
		});
		await page.goto('/settings/users?status=inactive');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.getByRole('button', { name: /actions for ravi kumar/i }).click();
		await page.getByRole('menuitem', { name: 'Move reports' }).click();
	}

	test('the dialog defaults to their manager; one report stays and is named', async ({ page }) => {
		await signInAsHr(page);
		await registerMock({
			method: 'POST',
			path: `/api/v1/users/${LEAVER.membership_id}/reports/transfer`,
			status: 200,
			body: {
				moved: [SANA.membership_id],
				skipped: [{ user_id: MEERA.membership_id, code: 'manager_not_eligible' }]
			}
		});
		await openMoveReports(page);
		await expect(page.getByText('2 people report to Ravi Kumar')).toBeVisible();
		await expect(page.getByLabel('New manager')).toHaveValue('');
		await page.getByLabel(/reason/i).fill('Left the company');
		await page.getByRole('button', { name: 'Move reports' }).last().click();
		await expect(page.getByText('1 report moved, 1 could not be moved')).toBeVisible();
		await expect(page.getByText(/Meera Menon/)).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/reports/transfer'));
		expect(JSON.parse(sent!.body)).toEqual({ reason: 'Left the company' });
	});

	test('a 422 is shown inline and the dialog stays open', async ({ page }) => {
		await signInAsHr(page);
		await registerMock({
			method: 'POST',
			path: `/api/v1/users/${LEAVER.membership_id}/reports/transfer`,
			status: 422,
			body: { error: 'manager_not_eligible', message: 'raw' }
		});
		await openMoveReports(page);
		await page.getByLabel(/reason/i).fill('Left');
		await page.getByRole('button', { name: 'Move reports' }).last().click();
		await expect(page.getByText(/64 levels deep/)).toBeVisible();
	});
});

test.describe('Leaver handover', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('lists the leaver’s leads for someone who may assign them', async ({ page }) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.users.view', 'crm.leads.read', 'crm.leads.assign']
		});
		await registerMocks([
			{ method: 'GET', path: `/api/v1/users/${LEAVER.membership_id}`, status: 200, body: LEAVER },
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: {
					items: [
						{
							id: U(70),
							tenant_id: TEST_TENANT_ID,
							stage: 'new',
							temperature: 'warm',
							contact_name: 'Dr. Anand Clinic',
							phone_e164: '+919876543210',
							has_drug_licence: false,
							has_gst: false,
							gst_verified: false,
							created_at: '2026-01-01T00:00:00Z',
							assignee_membership_id: LEAVER.membership_id
						}
					],
					has_more: false
				}
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads/handover-summary',
				status: 200,
				body: {
					assignee_membership_id: LEAVER.membership_id,
					leads_by_stage: { new: 1 },
					pending_reminders: 2
				}
			}
		]);
		await page.goto(`/settings/users/${LEAVER.membership_id}/handover`);
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByRole('heading', { name: 'Hand over leads' })).toBeVisible();
		await expect(page.getByText('Dr. Anand Clinic')).toBeVisible();
		await expect(page.getByRole('button', { name: /Reassign all/ })).toBeVisible();
	});
});
