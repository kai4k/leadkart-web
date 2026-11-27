import { expect, test, type Page } from './helpers/test';
import { registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { ACME, enterAcme } from './helpers/enter-scope';
import { expectScreenFits, FIT_SCREENS } from './helpers/screens';
import { memberReads } from './helpers/member-reads';
import { fakeTenantDto, fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';

/**
 * Screen fit of the people and admin apps with a record open (RW3-I6; owner rule: no screen scroll from 1280 x 585
 * up, one fluid layout): Roles (own and inside a company), Companies, People, the Hierarchy, and Team under the
 * scope tree, where the scope layout's own header and section nav sit above the app's. Every fixture is a Go answer.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const NAMES = [
	['Meera', 'Iyer'],
	['Ravi', 'Sharma'],
	['Kiran', 'Rao'],
	['Anjali', 'Gupta']
] as const;
const member = (n: number, over: Record<string, unknown> = {}) =>
	fakeUserDto({
		membership_id: U(n),
		person_id: U(50 + n),
		tenant_id: TEST_TENANT_ID,
		email: `member${n}@sunrisepharma.in`,
		first_name: NAMES[n % 4]![0],
		last_name: NAMES[n % 4]![1],
		designation: 'Medical Rep',
		...over
	});
const MEMBERS = Array.from({ length: 30 }, (_, i) => member(i));
const role = (n: number) => ({
	id: U(n),
	tenant_id: TEST_TENANT_ID,
	name: `Role ${n}`,
	hierarchy_level: 5,
	permissions: ['crm.leads.read', 'crm.leads.read_team', 'orders.orders.read'],
	is_active: true,
	is_system_default: false,
	is_super_admin: false,
	created_at: '2026-01-01T00:00:00Z'
});
const ROLES = Array.from({ length: 24 }, (_, i) => role(i));
const rolesList = {
	method: 'GET' as const,
	path: '/api/v1/roles',
	status: 200,
	body: { roles: ROLES, status_counts: { active: ROLES.length, inactive: 0 } }
};
const openMember = (m: ReturnType<typeof member>) => [
	{ method: 'GET' as const, path: `/api/v1/users/${m.membership_id}`, status: 200, body: m },
	{
		method: 'GET' as const,
		path: '/api/v1/users',
		query: { reports_to: m.membership_id },
		status: 200,
		body: { users: [], has_more: false }
	},
	// the pane's own reads (names, reporting-line history): the one shared fixture
	...memberReads(m.membership_id)
];
const leavers = {
	method: 'GET' as const,
	path: '/api/v1/users',
	query: { manager: 'inactive' },
	status: 200,
	body: { users: [], has_more: false }
};

async function settle(page: Page, path: string) {
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

for (const screen of FIT_SCREENS) {
	test.describe(`${screen.name}: the screen does not scroll with a record open`, () => {
		test.beforeEach(async ({ page }) => {
			await resetMock();
			await page.setViewportSize({ width: screen.width, height: screen.height });
		});

		test('Roles, a role open', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['tenant.admin', 'identity.roles.view', 'identity.users.view']
			});
			await registerMocks([
				rolesList,
				{ method: 'GET', path: `/api/v1/roles/${U(0)}`, status: 200, body: ROLES[0] }
			]);
			await settle(page, `/settings/roles/${U(0)}`);
			await expect(page.getByTestId('role-detail')).toBeVisible();
			await expectScreenFits(page);
		});

		test('Companies, a company open', async ({ page }) => {
			const companies = Array.from({ length: 30 }, (_, i) =>
				fakeTenantDto({
					id: U(i),
					slug: `company-${i}`,
					display_name: `Company ${i}`,
					legal_name: `Company ${i} Pvt Ltd`
				})
			);
			await signInAsTier(page, {
				tier: 'platform-super',
				permissions: ['platform.tenants.view', 'platform.tenants.manage'],
				is_super_user: true
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/platform/tenants',
					status: 200,
					body: {
						tenants: companies,
						has_more: false,
						status_counts: { active: 30, suspended: 0, pending: 0 }
					}
				}
			]);
			await settle(page, '/operator/tenants');
			await page
				.getByTestId('companies-list')
				.getByRole('button', { name: /Company 3 / })
				.first()
				.click();
			await expect(page.getByTestId('company-detail')).toBeVisible();
			await expectScreenFits(page);
		});

		test('People, a person open', async ({ page }) => {
			const person = {
				id: U(80),
				email: 'asha@sunrisepharma.in',
				first_name: 'Asha',
				last_name: 'Rao',
				is_active: true,
				is_globally_suspended: false,
				global_suspension_reason: '',
				created_at: '2026-01-01T00:00:00Z'
			};
			await signInAsTier(page, {
				tier: 'platform-super',
				permissions: ['platform.users.view', 'platform.users.manage']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/search',
					status: 200,
					body: { persons: [person], tenants: [], has_partial: false }
				},
				{ method: 'GET', path: `/api/v1/platform/persons/${person.id}`, status: 200, body: person },
				{
					method: 'GET',
					path: `/api/v1/platform/persons/${person.id}/memberships`,
					status: 200,
					body: { memberships: [] }
				},
				{
					method: 'GET',
					path: '/api/v1/platform/tenants',
					status: 200,
					body: { tenants: [], has_more: false }
				}
			]);
			await settle(page, '/operator/persons');
			await page.getByRole('searchbox', { name: /search people/i }).fill('asha');
			await page.getByRole('button', { name: /Asha Rao/ }).click();
			await expect(page.getByTestId('person-detail')).toBeVisible();
			await expectScreenFits(page);
		});

		test('Hierarchy, a level expanded and a member open', async ({ page }) => {
			const boss = MEMBERS[1]!;
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['tenant.admin', 'identity.users.view', 'identity.roles.view']
			});
			await registerMocks([
				{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } },
				{
					method: 'GET',
					path: '/api/v1/users',
					query: { manager: 'none' },
					status: 200,
					body: { users: MEMBERS.slice(0, 12), has_more: false }
				},
				leavers,
				{
					method: 'GET',
					path: '/api/v1/users',
					query: { reports_to: boss.membership_id, status: 'active' },
					status: 200,
					body: { users: MEMBERS.slice(12, 20), has_more: false }
				},
				...openMember(boss),
				{
					method: 'GET',
					path: '/api/v1/users',
					query: { reports_to: boss.membership_id, status: 'all' },
					status: 200,
					body: { users: [], has_more: false }
				}
			]);
			await settle(page, '/settings/users/hierarchy');
			const tree = page.getByTestId('org-tree');
			// the names repeat every fourth member: the boss (member 1) is the first Ravi Sharma of the top level
			await tree
				.getByRole('button', { name: /Show the reports of Ravi Sharma/ })
				.first()
				.click();
			await tree
				.locator('[data-slot="list-row"]')
				.filter({ hasText: 'Ravi Sharma' })
				.getByRole('button')
				.first()
				.click();
			await expect(page.getByTestId('member-detail')).toBeVisible();
			await expectScreenFits(page);
		});

		test('Team under the scope tree, a member open', async ({ page }) => {
			await enterAcme(page, {}, screen.width, screen.height);
			await registerMocks([
				{ method: 'GET', path: `/api/v1/tenants/${ACME.id}`, status: 200, body: ACME },
				{
					method: 'GET',
					path: '/api/v1/users',
					status: 200,
					body: { users: MEMBERS, has_more: false, status_counts: { active: 30, inactive: 0 } }
				},
				leavers,
				...openMember(MEMBERS[0]!)
			]);
			await settle(page, '/operator/scope/members');
			await page
				.getByRole('button', { name: /Meera Iyer/ })
				.first()
				.click();
			await expect(page.getByTestId('member-detail')).toBeVisible();
			await expectScreenFits(page);
		});

		test('Roles under the scope tree, a role open', async ({ page }) => {
			await enterAcme(page, {}, screen.width, screen.height);
			await registerMocks([
				rolesList,
				{ method: 'GET', path: `/api/v1/roles/${U(0)}`, status: 200, body: ROLES[0] }
			]);
			await settle(page, `/operator/scope/roles/${U(0)}`);
			await expect(page.getByTestId('role-detail')).toBeVisible();
			await expectScreenFits(page);
		});
	});
}
