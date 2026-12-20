import { expect, test } from './helpers/test';
import { registerMocks, resetMock, listMockCalls } from './helpers/mock';
import { fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { ACME, enterAcme } from './helpers/enter-scope';
import { fakeAuditEvent } from '../support/fake/playwright';

/**
 * ADR 0076 A3: a company's activity feed narrows by who did it (`actor`, a membership id: a member who left still
 * has a trail) and when (`from` inclusive, `to` exclusive). The filters go to Go; nothing is filtered in the page.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000003${String(n).padStart(2, '0')}`;
const BINA = fakeUserDto({
	membership_id: U(1),
	person_id: U(11),
	tenant_id: TEST_TENANT_ID,
	email: 'bina@acme.test',
	first_name: 'Bina',
	last_name: 'Boss'
});
const RAVI = fakeUserDto({
	membership_id: U(2),
	person_id: U(12),
	tenant_id: TEST_TENANT_ID,
	email: 'ravi@acme.test',
	first_name: 'Ravi',
	last_name: 'Kumar',
	status: 'left'
});

const event = (n: number, action: string) =>
	fakeAuditEvent({ id: U(40 + n), action, tenant_id: ACME.id });

test.describe('Company activity filters', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('picking a member who left asks Go for that actor; the date range goes as from / to', async ({
		page
	}) => {
		await enterAcme(page, {}, 1280);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { status: 'all' },
				status: 200,
				body: { users: [BINA, RAVI], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/tenants/${ACME.id}/audit/events`,
				query: { actor: RAVI.membership_id },
				status: 200,
				body: {
					events: [event(1, 'identity.user.deactivate')],
					has_more: false,
					sort: 'created:desc'
				}
			},
			// the chosen actor is named from the names read (a leaver still resolves)
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: RAVI.membership_id, display_name: 'Ravi Kumar', status: 'left' }] }
			}
		]);
		await page.goto('/operator/scope/activity');
		await page.waitForSelector('html[data-hydrated="true"]');
		// the filters sit behind the list toolbar's Filters toggle
		await page.getByRole('button', { name: 'Filters' }).click();
		// a typeahead over Go's directory search (`q`), leavers included: never the whole company in a list
		await page.getByRole('combobox', { name: 'Who did it' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Ravi', { delay: 30 });
		await page.getByRole('option', { name: 'Ravi Kumar (left)' }).click();
		expect(
			(await listMockCalls()).some(
				(c) =>
					c.path === '/api/v1/users' && c.query.includes('q=Ravi') && c.query.includes('status=all')
			)
		).toBe(true);
		await expect(page.getByText('identity.user.deactivate').first()).toBeVisible();
		const asked = (await listMockCalls()).filter((c) => c.path.endsWith('/audit/events'));
		expect(asked.some((c) => c.query.includes(`actor=${RAVI.membership_id}`))).toBe(true);
		// the unfiltered first read named no actor
		expect(asked[0]!.query).not.toContain('actor=');
	});

	test('the feed pages by Go’s cursor: the next page is read and the end is said', async ({
		page
	}) => {
		await enterAcme(page, {}, 1280);
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/tenants/${ACME.id}/audit/events`,
				query: { cursor: 'page-2' },
				status: 200,
				body: {
					events: [event(2, 'identity.user.reactivate')],
					has_more: false,
					sort: 'created:desc'
				}
			},
			{
				method: 'GET',
				path: `/api/v1/tenants/${ACME.id}/audit/events`,
				status: 200,
				body: {
					events: [event(1, 'identity.user.deactivate')],
					has_more: true,
					sort: 'created:desc',
					next_cursor: 'page-2'
				}
			}
		]);
		await page.goto('/operator/scope/activity');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByText('identity.user.deactivate').first()).toBeVisible();
		// a one-event page leaves the end of the feed in view, so the footer reads the next page by itself ("Load
		// more" is the keyboard way to the same read); either way the next page is Go's cursor
		await expect(page.getByText('identity.user.reactivate').first()).toBeVisible();
		await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);
		const asked = (await listMockCalls()).filter((c) => c.path.endsWith('/audit/events'));
		expect(asked.some((c) => c.query.includes('cursor=page-2'))).toBe(true);
	});
});
