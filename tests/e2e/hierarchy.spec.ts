import { expect, test } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { memberReads } from './helpers/member-reads';
import { signInAsTier } from './helpers/sign-in';
import { fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';

/**
 * The reporting hierarchy (/settings/users/hierarchy): a lazy tree. The top level is the members nobody manages
 * (Go's `manager=none`); a member's reports are read only when it is expanded (`reports_to=`), each level
 * keyset-paged by Go. A picked member opens beside the tree as page state: no member id in the address.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000008${String(n).padStart(2, '0')}`;
const member = (n: number, name: [string, string], over: Record<string, unknown> = {}) =>
	fakeUserDto({
		membership_id: U(n),
		person_id: U(50 + n),
		tenant_id: TEST_TENANT_ID,
		email: `member${n}@sunrisepharma.in`,
		first_name: name[0],
		last_name: name[1],
		designation: 'Manager',
		...over
	});

const BOSS = member(1, ['Bina', 'Boss']);
const REP = member(2, ['Sana', 'Shah'], { reports_to: BOSS.membership_id });

const PERMISSIONS = ['tenant.admin', 'identity.users.view', 'identity.roles.view'];

test.describe('Hierarchy: the lazy tree', () => {
	test.beforeEach(async () => resetMock());

	test('reads the top level first, a member’s reports only when expanded, and opens a member as page state', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
		await registerMocks([
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } },
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { manager: 'none' },
				status: 200,
				body: { users: [BOSS], has_more: false }
			},
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { manager: 'inactive' },
				status: 200,
				body: { users: [], has_more: false }
			},
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: BOSS.membership_id, status: 'active' },
				status: 200,
				body: { users: [REP], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/users/${REP.membership_id}`, status: 200, body: REP },
			...memberReads(REP.membership_id, [
				{ membership_id: BOSS.membership_id, display_name: 'Bina Boss' }
			]),
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: REP.membership_id, status: 'all' },
				status: 200,
				body: { users: [], has_more: false }
			}
		]);
		await page.goto('/settings/users/hierarchy');
		await page.waitForSelector('html[data-hydrated="true"]');
		const tree = page.getByTestId('org-tree');
		// a row holds two buttons naming the member (the chevron "Show the reports of …" and the row itself): the
		// row is anchored on its own slot, so the locator is one element under Playwright's strict mode
		const row = (name: string) =>
			tree.locator('[data-slot="list-row"]').filter({ hasText: name }).getByRole('button');
		await expect(row('Bina Boss')).toBeVisible();
		// nothing below the top is read until a member is expanded
		expect(
			(await listMockCalls()).some((c) => c.query.includes(`reports_to=${BOSS.membership_id}`))
		).toBe(false);
		await expect(tree.getByText('Sana Shah')).toHaveCount(0);

		await tree.getByRole('button', { name: /Show the reports of Bina Boss/ }).click();
		await expect(row('Sana Shah')).toBeVisible();

		await row('Sana Shah').click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		expect(new URL(page.url()).pathname).toBe('/settings/users/hierarchy');
		expect(page.url()).not.toContain(REP.membership_id);
	});
});
