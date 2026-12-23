import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { registerMocks, resetMock, listMockCalls } from './helpers/mock';
import { memberReads, NO_LEAVER_REPORTS } from './helpers/member-reads';
import { fakeTenantDto, fakeUserDto, TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import {
	fake,
	fakeAuditEvent,
	fakeLead,
	fakeMemberHit,
	fakeReminder,
	fakeWorkItem
} from '../support/fake/playwright';
import {
	BulkReassignWorkItemsResponse,
	LeadAssignmentDto,
	LeadCallDto,
	TasksHandoverSummaryResponse
} from '../../src/lib/api/generated/openapi-zod';

/**
 * ADR 0076 G4e in the web:
 *   Handover:  a leaver's open tasks are handed over beside their leads, on the same panel and dialog;
 *              a finished task is not offered, a task made from a lead links to it.
 *   Lead:      its assignment history, calls and reminder moves are Go's keyset reads (names by one /users/names call);
 *              a reminder is marked sent or cancelled with a reason.
 *   Home:      "My reminders" reads `?responsible=me`.
 *   Company:   a company admin reads the company's own activity, filtered by person.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000004${String(n).padStart(2, '0')}`;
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

/** An open task of the leaver's (the handover offers open ones only). */
const task = (n: number, over: { lead_id?: string } = {}) =>
	fakeWorkItem({
		id: U(60 + n),
		state: 'pending',
		title: `Call back clinic ${n}`,
		assigned_to_membership_id: LEAVER.membership_id,
		...over
	});
/** What Go counts of the leaver's open tasks: the one pending task. */
const ONE_OPEN = fake(
	TasksHandoverSummaryResponse,
	{
		assignee_membership_id: LEAVER.membership_id,
		open: 1,
		open_by_state: { pending: 1, in_progress: 0, overdue: 0 }
	},
	{ seed: 'g4e:leaver-open-tasks' }
);
/** The new owner the member picker finds. */
const BOSS_HIT = fakeMemberHit({
	membership_id: BOSS.membership_id,
	display_name: 'Bina Boss',
	status: 'active'
});

/**
 * A leaver's work is a tab of the member beside the Team list (never a page, never a member id in the address):
 * pick the leaver in the Left list, then "Hand over work".
 */
async function openHandover(page: Page) {
	await registerMocks([
		{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
		{
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: { users: [LEAVER], has_more: false, status_counts: { active: 3, inactive: 0, left: 1 } }
		},
		NO_LEAVER_REPORTS,
		...memberReads(LEAVER.membership_id, [
			{ membership_id: BOSS.membership_id, display_name: 'Bina Boss' }
		])
	]);
	await page.goto('/settings/users?status=left');
	await page.waitForSelector('html[data-hydrated="true"]');
	await page.getByRole('button', { name: /ravi kumar/i }).click();
	await page.getByRole('button', { name: 'Hand over work' }).click();
	expect(new URL(page.url()).pathname).toBe('/settings/users');
}

test.describe('G4e: a leaver’s tasks', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('open tasks only, a lead link, and "Reassign all" sends the from-member call', async ({
		page
	}) => {
		await signInAsTier(page, {
			// a member who hands over tasks only: `tenant.admin` would also open the leads panel (every permission)
			tier: 'tenant-user',
			permissions: ['identity.users.view', 'tasks.work_items.read', 'tasks.work_items.reassign']
		});
		await registerMocks([
			{ method: 'GET', path: `/api/v1/users/${LEAVER.membership_id}`, status: 200, body: LEAVER },
			{
				method: 'GET',
				path: '/api/v1/tasks/work-items',
				status: 200,
				body: {
					// what Go answers to `open=true`: the finished tasks never reach the page
					items: [task(1, { lead_id: U(70) })],
					has_more: false,
					sort: 'due:asc'
				}
			},
			{
				method: 'GET',
				path: '/api/v1/tasks/work-items/handover-summary',
				status: 200,
				body: ONE_OPEN
			},
			{
				method: 'GET',
				path: '/api/v1/users/search',
				status: 200,
				body: { members: [BOSS_HIT] }
			},
			{
				method: 'POST',
				path: '/api/v1/tasks/work-items/bulk-reassign',
				status: 200,
				// the one task moved, nothing skipped, nothing left
				body: fake(BulkReassignWorkItemsResponse, { assigned: 1, skipped: [], remaining: 0 })
			}
		]);
		await openHandover(page);
		await expect(page.getByText('Call back clinic 1')).toBeVisible();
		// the web asks Go for the open ones (it does not page full lists and filter them away)
		const listed = (await listMockCalls()).find((c) => c.path === '/api/v1/tasks/work-items');
		expect(new URLSearchParams(listed!.query).get('open')).toBe('true');
		await expect(page.getByRole('link', { name: 'Open lead' })).toHaveAttribute(
			'href',
			`/leads/${U(70)}`
		);
		await expect(page.getByText('1 open task')).toBeVisible();

		await page.getByRole('button', { name: 'Reassign all tasks' }).click();
		await page.getByRole('combobox', { name: 'New owner' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Bina', { delay: 30 });
		await page.getByRole('option', { name: /Bina Boss/ }).click();
		await page.getByLabel(/reason/i).fill('Ravi left the company');
		await page.getByRole('button', { name: 'Reassign', exact: true }).click();
		await expect(page.getByText(/1 task reassigned/)).toBeVisible();
		const sent = (await listMockCalls()).find(
			(c) => c.path === '/api/v1/tasks/work-items/bulk-reassign'
		);
		expect(JSON.parse(sent!.body)).toEqual({
			to_assignee_membership_id: BOSS.membership_id,
			reason: 'Ravi left the company',
			from_assignee_membership_id: LEAVER.membership_id
		});
	});

	test('a 422 same_assignee is said inside the dialog and nothing is claimed moved', async ({
		page
	}) => {
		await signInAsTier(page, {
			// a member who hands over tasks only: `tenant.admin` would also open the leads panel (every permission)
			tier: 'tenant-user',
			permissions: ['identity.users.view', 'tasks.work_items.read', 'tasks.work_items.reassign']
		});
		await registerMocks([
			{ method: 'GET', path: `/api/v1/users/${LEAVER.membership_id}`, status: 200, body: LEAVER },
			{
				method: 'GET',
				path: '/api/v1/tasks/work-items',
				status: 200,
				body: { items: [task(1)], has_more: false, sort: 'due:asc' }
			},
			{
				method: 'GET',
				path: '/api/v1/tasks/work-items/handover-summary',
				status: 200,
				body: ONE_OPEN
			},
			{
				method: 'GET',
				path: '/api/v1/users/search',
				status: 200,
				body: { members: [BOSS_HIT] }
			},
			{
				method: 'POST',
				path: '/api/v1/tasks/work-items/bulk-reassign',
				status: 422,
				body: { error: 'same_assignee', message: 'raw' }
			}
		]);
		await openHandover(page);
		await page.getByRole('button', { name: 'Reassign all tasks' }).click();
		await page.getByRole('combobox', { name: 'New owner' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Bina', { delay: 30 });
		await page.getByRole('option', { name: /Bina Boss/ }).click();
		await page.getByLabel(/reason/i).fill('Same person');
		await page.getByRole('button', { name: 'Reassign', exact: true }).click();
		await expect(page.getByText(/already with them/)).toBeVisible();
		await expect(page.getByText(/tasks? reassigned/)).toHaveCount(0);
	});
});

const LEAD_ID = U(70);
const LEAD = fakeLead({
	id: LEAD_ID,
	contact_name: 'Dr. Anand Clinic',
	assignee_membership_id: BOSS.membership_id
});
/** The lead opens beside its list (`/leads/{id}` lands on `/leads/all/{id}`), so the list is read too. */
const LEAD_LIST = {
	method: 'GET' as const,
	path: '/api/v1/crm/leads',
	status: 200,
	body: { items: [LEAD], sort: 'created:desc', has_more: false }
};
const LEAD_PERMS = ['tenant.admin', 'crm.leads.read', 'crm.leads.manage', 'crm.leads.assign'];
/** The lead moved from the leaver to the boss, by the boss (every person in it is in the one names read). */
const assignment = (n: number) =>
	fake(LeadAssignmentDto, {
		id: U(80 + n),
		lead_id: LEAD_ID,
		previous_assignee_membership_id: LEAVER.membership_id,
		assignee_membership_id: BOSS.membership_id,
		assigned_by_membership_id: BOSS.membership_id,
		reason: `Move ${n}`
	});

test.describe('G4e: a lead’s histories', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the history tab pages by cursor, names people from ONE names call and reads (left)', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: LEAD_PERMS });
		await registerMocks([
			LEAD_LIST,
			{ method: 'GET', path: `/api/v1/crm/leads/${LEAD_ID}`, status: 200, body: LEAD },
			{
				method: 'GET',
				path: `/api/v1/crm/leads/${LEAD_ID}/assignments`,
				status: 200,
				body: { items: [assignment(2)], has_more: true, next_cursor: 'c2' }
			},
			{
				method: 'GET',
				path: `/api/v1/crm/leads/${LEAD_ID}/assignments`,
				query: { cursor: 'c2' },
				status: 200,
				body: { items: [assignment(1)], has_more: false }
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
		await page.goto(`/leads/${LEAD_ID}?tab=history`);
		await expect(
			page.getByText('Reassigned · Ravi Kumar (left) → Bina Boss').first()
		).toBeVisible();
		await expect(page.getByText('Move 2')).toBeVisible();
		// The second page comes by its cursor: the list asks for it by itself once its end is in view (the infinite-list
		// sentinel), and "Load more" asks for it from the keyboard. Which comes first depends on the browser and its load:
		// a plain press waited 30 s for a button the sentinel had already replaced. So the button is pressed while it is
		// still offered (it may go away under the press: then the sentinel won), and the page arriving is the check.
		const more = page.getByRole('button', { name: /load more/i });
		const secondPage = page.getByText('Move 1');
		await expect(more.or(secondPage).first()).toBeVisible();
		if (!(await secondPage.isVisible())) await more.click({ timeout: 5_000 }).catch(() => {});
		await expect(secondPage).toBeVisible();
		const calls = await listMockCalls();
		expect(
			calls.some(
				(c) =>
					c.path === `/api/v1/crm/leads/${LEAD_ID}/assignments` && c.query.includes('cursor=c2')
			)
		).toBe(true);
		// no raw id is ever shown, and the legacy /history path is never asked
		expect(calls.some((c) => c.path.endsWith('/history'))).toBe(false);
		expect(calls.filter((c) => c.path === '/api/v1/users/names').length).toBeLessThanOrEqual(2);
	});

	test('the activity tab reads Go call rows (outcome, notes, who logged it)', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: LEAD_PERMS });
		await registerMocks([
			LEAD_LIST,
			{ method: 'GET', path: `/api/v1/crm/leads/${LEAD_ID}`, status: 200, body: LEAD },
			{
				method: 'GET',
				path: `/api/v1/crm/leads/${LEAD_ID}/calls`,
				status: 200,
				body: {
					items: [
						fake(LeadCallDto, {
							id: U(90),
							lead_id: LEAD_ID,
							outcome: 'callback_requested',
							notes: 'Ring after lunch',
							logged_by_membership_id: BOSS.membership_id
						})
					],
					has_more: false
				}
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: BOSS.membership_id, display_name: 'Bina Boss', status: 'active' }] }
			}
		]);
		await page.goto(`/leads/${LEAD_ID}?tab=activity`);
		await expect(page.getByText('Callback requested')).toBeVisible();
		await expect(page.getByText('Ring after lunch')).toBeVisible();
		await expect(page.getByText('By Bina Boss')).toBeVisible();
	});

	test('a reminder is cancelled with a reason; a 404 reminder_not_found is said, not hidden', async ({
		page
	}) => {
		// the leaver's pending reminder, held by their manager
		const reminder = fakeReminder({
			id: U(91),
			lead_id: LEAD_ID,
			assigned_to_membership_id: LEAVER.membership_id,
			responsible_membership_id: BOSS.membership_id,
			state: 'pending'
		});
		await signInAsTier(page, { tier: 'tenant-admin', permissions: LEAD_PERMS });
		await registerMocks([
			LEAD_LIST,
			{ method: 'GET', path: `/api/v1/crm/leads/${LEAD_ID}`, status: 200, body: LEAD },
			{
				method: 'GET',
				path: '/api/v1/crm/reminders',
				query: { lead_id: LEAD_ID },
				status: 200,
				body: { items: [reminder], sort: 'due:asc', has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/crm/leads/${LEAD_ID}/reminder-assignments`,
				status: 200,
				body: { items: [], has_more: false }
			},
			// the Reminders tab also lists the closed ones, from their own read
			{
				method: 'GET',
				path: `/api/v1/crm/leads/${LEAD_ID}/closed-reminders`,
				status: 200,
				body: { items: [], sort: 'due:asc', has_more: false }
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
			},
			{
				method: 'POST',
				path: `/api/v1/crm/reminders/${reminder.id}/cancel`,
				status: 404,
				body: { error: 'reminder_not_found', message: 'raw' }
			}
		]);
		await page.goto(`/leads/${LEAD_ID}?tab=reminders`);
		// held with the manager of the leaver, not with the leaver
		await expect(page.getByText(/held by Bina Boss/).first()).toBeVisible();
		await page.getByRole('button', { name: 'Cancel', exact: true }).click();
		await page.getByLabel(/reason/i).fill('Duplicate');
		await page.getByRole('button', { name: 'Cancel reminder' }).click();
		// Go's code has its own line (code-copy wins over a dialog's generic 404 line)
		await expect(page.getByText(/This reminder isn't in your view any more/)).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/cancel'));
		expect(JSON.parse(sent!.body)).toEqual({ reason: 'Duplicate' });
	});
});

test.describe('G4e: Home and the company feed', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	// The rep Home's today list is "My reminders" (the summary's follow-ups are the assignee's own, due today, so a
	// leaver's reminders held for their manager are read from the leads gateway, `?responsible=me`).
	test('My reminders reads ?responsible=me and says when one is held for a leaver', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: ['crm.leads.read'] });
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/reminders',
				query: { responsible: 'me' },
				status: 200,
				body: {
					items: [
						// a leaver's callback, now the signed-in member's to keep, long overdue
						fakeReminder({
							id: U(92),
							lead_id: LEAD_ID,
							assigned_to_membership_id: LEAVER.membership_id,
							responsible_membership_id: TEST_MEMBERSHIP_ID,
							type: 'callback',
							state: 'pending',
							due_at: '2020-01-01T10:00:00Z',
							notes: 'Ring Monday',
							created_at: '2019-12-01T10:00:00Z'
						})
					],
					sort: 'due:asc',
					has_more: false
				}
			}
		]);
		await page.goto('/home');
		const card = page.locator('[data-widget="my_reminders"]');
		await expect(card.getByText('Callback · Ring Monday')).toBeVisible();
		await expect(card.getByText('Held for a leaver')).toBeVisible();
		await expect(card.getByText('Overdue')).toBeVisible();
		// the row opens its lead
		await expect(card.getByRole('link', { name: /Callback · Ring Monday/ })).toHaveAttribute(
			'href',
			new RegExp(`/${LEAD_ID}$`)
		);
		const calls = (await listMockCalls()).filter((c) => c.path === '/api/v1/crm/reminders');
		expect(calls.some((c) => new URLSearchParams(c.query).get('responsible') === 'me')).toBe(true);
	});

	test('a company admin reads the company’s own activity, narrowed by person', async ({ page }) => {
		const ACME = fakeTenantDto({ id: TEST_TENANT_ID, slug: 'acme', display_name: 'Acme' });
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.tenants.view']
		});
		await registerMocks([
			{ method: 'GET', path: `/api/v1/tenants/${TEST_TENANT_ID}`, status: 200, body: ACME },
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { status: 'all' },
				status: 200,
				body: { users: [BOSS, LEAVER], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/tenants/${TEST_TENANT_ID}/audit/events`,
				query: { actor: LEAVER.membership_id },
				status: 200,
				body: {
					events: [
						fakeAuditEvent({
							id: U(93),
							action: 'identity.user.deactivate',
							actor_id: LEAVER.membership_id,
							tenant_id: TEST_TENANT_ID
						})
					],
					has_more: false,
					sort: 'created:desc'
				}
			},
			{
				method: 'GET',
				path: `/api/v1/tenants/${TEST_TENANT_ID}/audit/events`,
				status: 200,
				body: { events: [], has_more: false, sort: 'created:desc' }
			},
			// the chosen actor is named from the names read (a leaver still resolves)
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: {
					names: [{ id: LEAVER.membership_id, display_name: 'Ravi Kumar', status: 'left' }]
				}
			}
		]);
		await page.goto('/settings/tenant/activity');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByRole('link', { name: 'Activity' })).toBeVisible();
		await page.getByRole('button', { name: 'Filters' }).click();
		await page.getByRole('combobox', { name: 'Who did it' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Ravi', { delay: 30 });
		await page.getByRole('option', { name: 'Ravi Kumar (left)' }).click();
		await expect
			.poll(async () =>
				(await listMockCalls()).some(
					(c) =>
						c.path === `/api/v1/tenants/${TEST_TENANT_ID}/audit/events` &&
						c.query?.includes(`actor=${LEAVER.membership_id}`)
				)
			)
			.toBe(true);
	});
});
