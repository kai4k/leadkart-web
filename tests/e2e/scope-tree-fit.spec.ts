import { expect, test, type Page } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { ACME, enterAcme } from './helpers/enter-scope';
import { SCREEN_SAMPLES } from './helpers/screens';
import { fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { settingsFixture } from '../unit/features/company-settings/company-settings-fixtures';
import { fakeRole } from '../support/fake/playwright';

/**
 * The company scope tree fits the screen (owner rule: no screen scroll from 1280 x 768 up). Its header is the
 * tenant-context banner, where the company's name is the page's one <h1> beside Exit; every section is ONE sheet
 * under it whose nav pane lists the sections (the AppFrame pattern, like Settings). The Team and Roles lists keep
 * rows to click at the smallest size. The company stays out of the address bar (CLAUDE.md rule 10). The record-open
 * cases of Team and Roles are in people-admin-fit.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000008${String(n).padStart(2, '0')}`;
const MEMBERS = Array.from({ length: 30 }, (_, i) =>
	fakeUserDto({
		membership_id: U(i),
		person_id: U(50 + i),
		tenant_id: TEST_TENANT_ID,
		email: `member${i}@acmepharma.in`,
		first_name: 'Meera',
		last_name: `Iyer ${i}`
	})
);
const ROLES = Array.from({ length: 24 }, (_, i) =>
	fakeRole({
		id: U(i),
		tenant_id: TEST_TENANT_ID,
		name: `Role ${i}`,
		hierarchy_level: 5,
		permissions: ['crm.leads.read']
	})
);

const SECTIONS = ['profile', 'members', 'roles', 'activity', 'settings'] as const;

async function scopeMocks() {
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: { users: MEMBERS, has_more: false, status_counts: { active: 30, inactive: 0, left: 0 } }
		},
		{
			method: 'GET',
			path: '/api/v1/roles',
			status: 200,
			body: { has_more: false, roles: ROLES, status_counts: { active: ROLES.length, inactive: 0 } }
		},
		{
			method: 'GET',
			path: '/api/v1/company/commerce-settings',
			status: 200,
			body: settingsFixture()
		}
	]);
}

/** The section the nav pane marks, by clicking it in the sheet's nav pane (a user's way between sections). */
async function openSection(page: Page, name: (typeof SECTIONS)[number]) {
	const nav = page.locator('[data-region="nav"]').getByRole('navigation', {
		name: 'Tenant sections'
	});
	await nav.getByRole('link', { name: new RegExp(`^${name}$`, 'i') }).click();
	await page.waitForURL(new RegExp(`/operator/scope/${name}$`));
	await expect(nav.getByRole('link', { name: new RegExp(`^${name}$`, 'i') })).toHaveAttribute(
		'aria-current',
		'page'
	);
}

for (const screen of SCREEN_SAMPLES) {
	test.describe(`${screen.name}, the company scope tree: ${screen.promise}`, () => {
		test.beforeEach(async ({ page }) => {
			await enterAcme(page, {}, screen.width, screen.height);
			await scopeMocks();
		});

		test('one header (the banner heads the page) and every section is one sheet with the sections as its nav pane', async ({
			page
		}) => {
			const banner = page.getByRole('region', { name: 'Tenant context' });
			for (const name of SECTIONS) {
				await openSection(page, name);
				await expect(page.locator('h1')).toHaveCount(1);
				await expect(
					banner.getByRole('heading', { level: 1, name: ACME.display_name })
				).toBeVisible();
				await expect(banner.getByRole('button', { name: 'Exit context' })).toBeVisible();
				// the sections are the sheet's nav pane, not a row above it
				await expect(page.locator('[data-slot="app-frame"]')).toHaveCount(1);
				await screen.expectScreen(page, page.locator('[data-slot="app-frame"]'));
				const { pathname, search } = new URL(page.url());
				expect(`${pathname}${search}`.toLowerCase(), `address bar on ${name}`).not.toContain(
					'acme'
				);
				expect(`${pathname}${search}`, `address bar on ${name}`).not.toContain(ACME.id);
			}
		});

		test('the Team and Roles lists keep rows to click', async ({ page }) => {
			for (const [name, list, first] of [
				['members', 'team-list', 'Meera Iyer 0'],
				['roles', 'roles-list', 'Role 0']
			] as const) {
				await openSection(page, name);
				const row = page
					.getByTestId(list)
					.locator('[data-slot="list-row"]')
					.filter({ hasText: first })
					.first();
				// a real click: nothing covers the row and it is inside the pane's clip
				await screen.expectScreen(page, row);
				// below the floor the screen scrolls: a person brings the row into view first (it lands below the banner)
				await row.scrollIntoViewIfNeeded();
				// the row is clickable: its centre hits the row itself (nothing covers it, it is inside the pane's
				// clip); opening it is people-admin-fit's record-open case
				const hit = await row.evaluate((el) => {
					const r = el.getBoundingClientRect();
					const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
					return { inside: el.contains(at), height: Math.round(r.height) };
				});
				expect(hit.inside, `a ${name} row takes the click`).toBe(true);
				expect(hit.height).toBeGreaterThan(0);
			}
		});
	});
}
