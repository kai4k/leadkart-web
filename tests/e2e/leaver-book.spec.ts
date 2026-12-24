import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeUserDto, TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { memberReads, NO_LEAVER_REPORTS } from './helpers/member-reads';
import {
	fake,
	fakeLead,
	fakeMemberHit,
	fakePage,
	fakeUserHandover
} from '../support/fake/playwright.ts';
import { BulkAssignLeadsResponse } from '../../src/lib/api/generated/openapi-zod.ts';

/**
 * ADR 0077, "the book X left": a handover id in a link narrows the Leads list to the leads that handover moved,
 * and "Assign the whole book" hands them all to a replacement in one action; the Team list flags a leaver whose
 * work still waits for an owner. The Go side is held by its own e2e and EXPLAIN gates; here the mock stands for it.
 */

const BOOK = '0191d8a0-7b3c-7e55-9c2a-5d1f3e4a6b70';
const U = (n: number) => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const NEW_REP = U(60);

const names = {
	method: 'GET' as const,
	path: '/api/v1/users/names',
	status: 200,
	body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
};
const search = {
	method: 'GET' as const,
	path: '/api/v1/users/search',
	status: 200,
	body: {
		members: [fakeMemberHit({ membership_id: NEW_REP, display_name: 'Asha Rao', status: 'active' })]
	}
};
const leadsOfTheBook = {
	method: 'GET' as const,
	path: '/api/v1/crm/leads',
	status: 200,
	body: fakePage(
		(i) =>
			fakeLead({
				id: U(i + 1),
				tenant_id: TEST_TENANT_ID,
				stage: 'contacted',
				contact_name: `Mahesh Agarwal ${i + 1}`,
				assignee_membership_id: TEST_MEMBERSHIP_ID
			}),
		2,
		{ sort: 'created:desc' }
	)
};

async function openLeads(page: Page, path: string, permissions: string[]) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('The book a leaver left', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('a handover link keeps its id through the redirect, narrows the list and shows a chip', async ({
		page
	}) => {
		await registerMocks([leadsOfTheBook, names]);
		await openLeads(page, `/leads?handover=${BOOK}`, ['crm.leads.read']);
		await expect(page).toHaveURL(new RegExp(`/leads/all\\?handover=${BOOK}`));
		await expect(page.getByText('The book a leaver left').first()).toBeVisible();
		await expect(page.getByTestId('leads-list').getByText('Mahesh Agarwal 1')).toBeVisible();
		await expect
			.poll(async () =>
				(await listMockCalls()).some(
					(c) => c.path === '/api/v1/crm/leads' && c.query.includes(`handover=${BOOK}`)
				)
			)
			.toBe(true);
		// someone who may not assign is offered no action on the book
		await expect(page.getByRole('button', { name: 'Assign the whole book' })).toHaveCount(0);
	});

	test('a hand-edited id is read as absent, never sent to Go', async ({ page }) => {
		await registerMocks([leadsOfTheBook, names]);
		await openLeads(page, '/leads/all?handover=not-an-id', ['crm.leads.read']);
		await expect(page.getByTestId('leads-list').getByText('Mahesh Agarwal 1')).toBeVisible();
		const asked = (await listMockCalls()).filter((c) => c.path === '/api/v1/crm/leads');
		expect(asked.every((c) => !c.query.includes('handover'))).toBe(true);
	});

	test('"Assign the whole book" sends the batch to the new owner in one action', async ({
		page
	}) => {
		await registerMocks([
			leadsOfTheBook,
			names,
			search,
			{
				method: 'POST',
				path: '/api/v1/crm/leads/bulk-assign',
				status: 200,
				body: fake(BulkAssignLeadsResponse, { assigned: 2, skipped: [], remaining: 0 })
			}
		]);
		await openLeads(page, `/leads/all?handover=${BOOK}`, ['crm.leads.read', 'crm.leads.assign']);
		await page.getByRole('button', { name: 'Assign the whole book' }).click();
		await page.getByRole('combobox', { name: 'New owner' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Asha', { delay: 30 });
		await page.getByRole('option', { name: /Asha Rao/ }).click();
		await page.getByLabel(/reason/i).fill('Replacement hire');
		await page.getByRole('button', { name: 'Reassign', exact: true }).click();
		await expect(page.getByText(/2 leads reassigned/)).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path === '/api/v1/crm/leads/bulk-assign');
		expect(JSON.parse(sent!.body)).toEqual({
			from_batch_id: BOOK,
			to_assignee_membership_id: NEW_REP,
			reason: 'Replacement hire'
		});
	});
});

test.describe('Team: work waiting', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('a leaver whose work stayed behind is flagged in the list, and one that finished is not', async ({
		page
	}) => {
		const leaver = (n: number, status: 'needs_owner' | 'done') =>
			fakeUserDto({
				membership_id: U(70 + n),
				person_id: U(80 + n),
				tenant_id: TEST_TENANT_ID,
				email: `leaver${n}@sunrisepharma.in`,
				first_name: ['Ravi', 'Kiran'][n]!,
				last_name: 'Sharma',
				status: 'left',
				handover: fakeUserHandover({
					status,
					requests_cancelled: 0,
					reports: { moved: 0, skipped: 0 },
					work: [
						{ kind: 'leads', chosen: 'fallback', assigned: 0, left: status === 'done' ? 0 : 9 }
					]
				})
			});
		const waiting = leaver(0, 'needs_owner');
		const finished = leaver(1, 'done');
		await registerMocks([
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
			NO_LEAVER_REPORTS,
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: {
					users: [waiting, finished],
					has_more: false,
					status_counts: { active: 3, inactive: 0, left: 2 }
				}
			},
			...memberReads(waiting.membership_id)
		]);
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: [
				'tenant.admin',
				'identity.users.view',
				'identity.users.update',
				'identity.roles.view'
			]
		});
		await page.goto('/settings/users?status=left');
		await page.waitForSelector('html[data-hydrated="true"]');
		const rows = page.getByRole('button', { name: /Sharma/ });
		await expect(rows).toHaveCount(2);
		await expect(
			page.getByRole('button', { name: /Ravi Sharma/ }).getByText('Work waiting')
		).toBeVisible();
		await expect(
			page.getByRole('button', { name: /Kiran Sharma/ }).getByText('Work waiting')
		).toHaveCount(0);
	});
});
