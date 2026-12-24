import { expect, settle, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { registerMock, registerMocks, resetMock, listMockCalls } from './helpers/mock';
import { fakeTenantDto, fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { persona, TEAM_LEAD } from '../support/go-personas';
import { memberReads, NO_LEAVER_REPORTS, noTasksToHandOver } from './helpers/member-reads';
import { fake, fakeLead, fakeMemberHit, fakePlatformAccess } from '../support/fake/playwright';
import {
	BulkAssignLeadsResponse,
	HandoverSummaryResponse,
	ReportingChangeDto,
	TransferReportsResponse
} from '../../src/lib/api/generated/openapi-zod';

// Go's seeded roles, built by the one persona builder (checked against Go's role catalogue by go-personas-pinned)
const HR_EXECUTIVE = persona({ roles: ['HR Executive'] });

/**
 * ADR 0076 in the web: the platform-access trail, a leaver's reports transfer and a leaver's lead handover.
 *
 *   Operator:  /operator/audit lists what staff did inside companies, with the reason they gave; a
 *              tenant-view operator without platform.audit.view is sent away.
 *   Team:      an inactive member who managed people offers "Move reports"; the dialog defaults to their own
 *              manager (no manager_id sent), names a report that could not move, and shows a 422 inline.
 *   Handover:  a leaver's "Hand over work" tab (beside the Team list) lists their leads and reassigns the ticked ones.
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
	status: 'left',
	reports_to: BOSS.membership_id
});
/** The leaver's pane reads beside their detail (their manager's name, their reporting-line history). */
const LEAVER_READS = memberReads(LEAVER.membership_id, [
	{ membership_id: BOSS.membership_id, display_name: 'Bina Boss' }
]);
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
				body: { has_more: false, tenants: [ACME] }
			},
			{
				method: 'GET',
				path: '/api/v1/platform/audit/access',
				status: 200,
				body: {
					entries: [
						// Go names the company on the row (RW3-1)
						fakePlatformAccess({
							id: U(50),
							tenant_id: ACME.id,
							tenant_display_name: 'Acme Pharma',
							reason: 'Onboarding call 4411'
						})
					],
					has_more: false
				}
			}
		]);
		await page.goto('/operator/audit');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByRole('heading', { name: 'Platform access' })).toBeVisible();
		// the entry names its company (the company filter's <select> holds the name too, as a hidden option)
		await expect(page.getByRole('cell', { name: 'Acme Pharma' })).toBeVisible();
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
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: {
					users: [BOSS, SANA, MEERA],
					has_more: false,
					status_counts: { active: 3, inactive: 0, left: 1 }
				}
			},
			// Go's filters (ADR 0076 G4d): who still reports to a leaver, and a member's direct reports of any status
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { manager: 'left' },
				status: 200,
				body: { users: [SANA, MEERA], has_more: false }
			},
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: LEAVER.membership_id, status: 'all' },
				status: 200,
				body: { users: [SANA, MEERA], has_more: false }
			}
		]);
	}

	async function openMoveReports(page: Page) {
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			query: { status: 'left' },
			status: 200,
			body: {
				users: [LEAVER],
				has_more: false,
				status_counts: { active: 3, inactive: 0, left: 1 }
			}
		});
		await registerMock({
			method: 'GET',
			path: `/api/v1/users/${LEAVER.membership_id}`,
			status: 200,
			body: LEAVER
		});
		await registerMocks(LEAVER_READS);
		await page.goto('/settings/users?status=left');
		await page.waitForSelector('html[data-hydrated="true"]');
		// the leaver opens beside the list; "Move reports" is in its footer (its reports are Go's reports_to answer)
		await page.getByRole('button', { name: /ravi kumar/i }).click();
		await page.getByRole('button', { name: 'Move reports' }).click();
	}

	test('the dialog defaults to their manager; one report stays and is named', async ({ page }) => {
		await signInAsHr(page);
		await registerMock({
			method: 'POST',
			path: `/api/v1/users/${LEAVER.membership_id}/reports/transfer`,
			status: 200,
			body: fake(TransferReportsResponse, {
				moved: [SANA.membership_id],
				skipped: [{ user_id: MEERA.membership_id, code: 'manager_not_eligible' }]
			})
		});
		await openMoveReports(page);
		await expect(page.getByText('2 people report to Ravi Kumar')).toBeVisible();
		// nothing picked: the field reads the default (their manager, or Go's nearest active one)
		await expect(page.getByRole('combobox', { name: 'New manager' })).toContainText(/manager/);
		await page.getByLabel(/reason/i).fill('Left the company');
		await page.getByRole('button', { name: 'Move reports' }).last().click();
		// the shared transfer summary's wording (TransferResult)
		await expect(page.getByText('1 report moved, 1 skipped')).toBeVisible();
		// named in the dialog's result (the pane behind lists the reports too)
		await expect(page.getByRole('dialog').getByText(/Meera Menon/)).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/reports/transfer'));
		expect(JSON.parse(sent!.body)).toEqual({ reason: 'Left the company' });
	});

	test('the members under a leaver are flagged from Go’s manager=left answer', async ({ page }) => {
		await signInAsHr(page);
		await page.goto('/settings/users');
		await page.waitForSelector('html[data-hydrated="true"]');
		// Sana and Meera are in Go's manager=left list; Bina is not
		const rows = page.locator('[data-slot="list-row"]');
		const flagged = rows.filter({ hasText: 'Manager left' });
		await expect(flagged).toHaveCount(2);
		await expect(flagged.filter({ hasText: 'Sana Shah' })).toHaveCount(1);
		await expect(rows.filter({ hasText: 'Bina Boss' })).not.toContainText('Manager left');
		const asked = (await listMockCalls()).filter((c) => c.path === '/api/v1/users');
		expect(asked.some((c) => c.query.includes('manager=left'))).toBe(true);
	});

	test('the reporting history names who moved whom, and support is never a person', async ({
		page
	}) => {
		await signInAsHr(page);
		await registerMocks([
			{ method: 'GET', path: `/api/v1/users/${SANA.membership_id}`, status: 200, body: SANA },
			{
				method: 'GET',
				path: `/api/v1/users/${SANA.membership_id}/reporting-history`,
				status: 200,
				body: {
					changes: [
						fake(ReportingChangeDto, {
							id: U(80),
							previous_manager_id: LEAVER.membership_id,
							manager_id: BOSS.membership_id,
							changed_by: BOSS.membership_id,
							by_support: false,
							reason: 'Ravi left',
							batch_id: U(90),
							changed_at: '2026-11-25T09:00:00Z'
						}),
						fake(ReportingChangeDto, {
							id: U(81),
							manager_id: LEAVER.membership_id,
							by_support: true,
							changed_at: '2026-10-01T09:00:00Z'
						})
					],
					has_more: false
				}
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: {
					names: [
						{ id: LEAVER.membership_id, display_name: 'Ravi Kumar', status: 'left' },
						{ id: BOSS.membership_id, display_name: 'Bina Boss', status: 'active' }
					]
				}
			}
		]);
		await page.goto('/settings/users');
		await page.waitForSelector('html[data-hydrated="true"]');
		// the member and the tab are page state, never part of the address
		await page.getByRole('button', { name: /sana shah/i }).click();
		await page.getByRole('tab', { name: 'Reports' }).click();
		await expect(page.getByText('Moved from Ravi Kumar (left) to Bina Boss')).toBeVisible();
		await expect(page.getByText('By Bina Boss · part of a bulk move')).toBeVisible();
		await expect(page.getByText('Ravi left')).toBeVisible();
		await expect(page.getByText('By LeadKart support')).toBeVisible();
		// names come from the per-id names cache: each person is asked for once, whichever read needs them first
		const asked = (await listMockCalls())
			.filter((c) => c.path === '/api/v1/users/names')
			.flatMap((c) => new URLSearchParams(c.query).get('ids')!.split(','));
		expect(asked.sort()).toEqual([BOSS.membership_id, LEAVER.membership_id].sort());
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

	/**
	 * A leaver's work is a tab of the member beside the Team list (no page, no member id in the address): pick the
	 * leaver in the inactive list, then "Hand over work".
	 */
	async function openHandover(page: Page) {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: {
					users: [LEAVER],
					has_more: false,
					status_counts: { active: 3, inactive: 0, left: 1 }
				}
			},
			NO_LEAVER_REPORTS,
			...LEAVER_READS,
			// a company admin may hand tasks over too: the leaver holds none
			...noTasksToHandOver(LEAVER.membership_id)
		]);
		await page.goto('/settings/users?status=left');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.getByRole('button', { name: /ravi kumar/i }).click();
		await page.getByRole('button', { name: 'Hand over work' }).click();
		expect(new URL(page.url()).pathname).toBe('/settings/users');
	}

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
						fakeLead({
							id: U(70),
							contact_name: 'Dr. Anand Clinic',
							created_at: '2026-01-01T00:00:00Z',
							assignee_membership_id: LEAVER.membership_id
						})
					],
					has_more: false,
					sort: 'created:desc'
				}
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads/handover-summary',
				status: 200,
				body: fake(HandoverSummaryResponse, {
					assignee_membership_id: LEAVER.membership_id,
					leads_by_stage: { new: 1 },
					pending_reminders: 2
				})
			}
		]);
		await openHandover(page);
		await expect(page.getByRole('tab', { name: 'Hand over work' })).toBeVisible();
		await expect(page.getByText('Dr. Anand Clinic')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Reassign all leads' })).toBeVisible();
	});

	const LEAD = fakeLead({
		id: U(70),
		stage: 'converted',
		contact_name: 'Dr. Anand Clinic',
		created_at: '2026-01-01T00:00:00Z',
		assignee_membership_id: LEAVER.membership_id
	});
	const handoverMocks = [
		{ method: 'GET', path: `/api/v1/users/${LEAVER.membership_id}`, status: 200, body: LEAVER },
		{
			method: 'GET',
			path: '/api/v1/crm/leads',
			status: 200,
			body: { items: [LEAD], has_more: false, sort: 'created:desc' }
		},
		{
			method: 'GET',
			path: '/api/v1/crm/leads/handover-summary',
			status: 200,
			body: fake(
				HandoverSummaryResponse,
				{
					assignee_membership_id: LEAVER.membership_id,
					leads_by_stage: { converted: 1 },
					pending_reminders: 0
				},
				{ seed: 'handover-converted' }
			)
		},
		{
			method: 'GET',
			path: '/api/v1/users/search',
			status: 200,
			body: {
				members: [
					fakeMemberHit({
						membership_id: BOSS.membership_id,
						display_name: 'Bina Boss',
						status: 'active'
					})
				]
			}
		}
	] as const;

	test('"Reassign all" sends everything of the leaver to the new owner, converted leads included', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.users.view', 'crm.leads.read', 'crm.leads.assign']
		});
		await registerMocks([
			...handoverMocks,
			{
				method: 'POST',
				path: '/api/v1/crm/leads/bulk-assign',
				status: 200,
				body: fake(BulkAssignLeadsResponse, { assigned: 1, skipped: [], remaining: 0 })
			}
		]);
		await openHandover(page);
		await page.getByRole('button', { name: 'Reassign all leads' }).click();
		await page.getByRole('combobox', { name: 'New owner' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Bina', { delay: 30 });
		await page.getByRole('option', { name: /Bina Boss/ }).click();
		await page.getByLabel(/reason/i).fill('Ravi left the company');
		await page.getByRole('button', { name: 'Reassign', exact: true }).click();
		await expect(page.getByText(/1 lead reassigned/)).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path === '/api/v1/crm/leads/bulk-assign');
		expect(JSON.parse(sent!.body)).toEqual({
			to_assignee_membership_id: BOSS.membership_id,
			reason: 'Ravi left the company',
			from_assignee_membership_id: LEAVER.membership_id
		});
	});

	test('a 422 assignee_not_eligible is said in the dialog and nothing is claimed moved', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.users.view', 'crm.leads.read', 'crm.leads.assign']
		});
		await registerMocks([
			...handoverMocks,
			{
				method: 'POST',
				path: '/api/v1/crm/leads/bulk-assign',
				status: 422,
				body: { error: 'assignee_not_eligible', message: 'raw' }
			}
		]);
		await openHandover(page);
		await page.getByRole('button', { name: 'Reassign all leads' }).click();
		await page.getByRole('combobox', { name: 'New owner' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Bina', { delay: 30 });
		await page.getByRole('option', { name: /Bina Boss/ }).click();
		await page.getByLabel(/reason/i).fill('Ravi left');
		await page.getByRole('button', { name: 'Reassign', exact: true }).click();
		await expect(page.getByText(/active member within your team/)).toBeVisible();
		await expect(page.getByText(/lead reassigned/)).toHaveCount(0);
	});

	test('a caller who may assign leads but not read them is told so, and no lead is requested', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['identity.users.view', 'crm.leads.assign']
		});
		await registerMocks([
			...handoverMocks,
			...LEAVER_READS,
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: {
					users: [LEAVER],
					has_more: false,
					status_counts: { active: 3, inactive: 0, left: 1 }
				}
			}
		]);
		await page.goto('/settings/users?status=left');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.getByRole('button', { name: /ravi kumar/i }).click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		// the member's pane offers no handover to a caller who may not read the work
		await expect(page.getByRole('button', { name: 'Hand over work' })).toHaveCount(0);
		await expect(page.getByRole('tab', { name: 'Hand over work' })).toHaveCount(0);
		expect((await listMockCalls()).some((c) => c.path === '/api/v1/crm/leads')).toBe(false);
	});

	test('a seeded Team Lead is offered "Hand over work" on a leaver; an HR Executive is not', async ({
		page
	}) => {
		const asks = async (grants: readonly string[]) => {
			// the previous case's open member may still be reading its Profile tab: let those reads land before the reset
			await settle(page.context());
			await resetMock();
			await signInAsTier(page, { tier: 'tenant-user', permissions: [...grants] });
			await registerMocks([
				{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
				{
					method: 'GET',
					path: '/api/v1/users',
					status: 200,
					body: {
						users: [LEAVER],
						has_more: false,
						status_counts: { active: 3, inactive: 0, left: 1 }
					}
				},
				NO_LEAVER_REPORTS
			]);
			await registerMock({
				method: 'GET',
				path: `/api/v1/users/${LEAVER.membership_id}`,
				status: 200,
				body: LEAVER
			});
			await registerMocks(LEAVER_READS);
			await page.goto('/settings/users?status=left');
			await page.waitForSelector('html[data-hydrated="true"]');
			await page.getByRole('button', { name: /ravi kumar/i }).click();
			await expect(page.getByTestId('member-detail')).toBeVisible();
			return page.getByRole('button', { name: 'Hand over work' }).count();
		};
		expect(await asks(TEAM_LEAD.permissions)).toBe(1);
		expect(await asks(HR_EXECUTIVE.permissions)).toBe(0);
	});
});
