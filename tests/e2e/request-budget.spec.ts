import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { ACME, giveScopeReason, openCompany } from './helpers/enter-scope';
import { signInAsTier } from './helpers/sign-in';
import { fakeUserDto, TEST_TENANT_ID, TEST_TENANT_SLUG } from './helpers/fake-jwt';
import { fakeRole } from '../support/fake/playwright';
import { pageSettled } from './helpers/page-settled-waits';

/**
 * The request budget of a page load. Go rate-limits per signed-in member (10 a second, burst 60), and every call
 * the BFF makes for a page, the server render and the browser alike, spends from that one bucket. A person moving
 * through the company's people screens loads a page every few seconds, so each load names the calls it may make,
 * and a screen that asks twice for what it has (a second picker, a re-read on mount, the look read on every load)
 * fails here before it fails against the live Go (429).
 *
 * The calls are the mock Go API's own list: what the BFF asked of Go, whoever caused it.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const MEMBERS = Array.from({ length: 3 }, (_, i) =>
	fakeUserDto({
		membership_id: U(i),
		person_id: U(50 + i),
		tenant_id: TEST_TENANT_ID,
		email: `member${i}@acmepharma.in`,
		first_name: 'Meera',
		last_name: `Iyer ${i}`
	})
);
const ROLES = Array.from({ length: 3 }, (_, i) =>
	fakeRole({ id: U(i), tenant_id: TEST_TENANT_ID, name: `Role ${i}`, hierarchy_level: 5 })
);

/** The Go calls made while `run` ran, as `METHOD /path?query`, in order. */
async function callsDuring(run: () => Promise<void>): Promise<string[]> {
	const before = (await listMockCalls()).length;
	await run();
	const calls = (await listMockCalls()).slice(before);
	return calls.map((c) => `${c.method} ${c.path.replace('/api/v1', '')}${c.query}`);
}

const count = (calls: string[], needle: string) => calls.filter((c) => c === needle).length;

async function loadSettled(page: Page, path: string) {
	// the harness `goto` waits for hydration
	await page.goto(path);
	await pageSettled(page);
}

test.beforeEach(async ({ page }) => {
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: [
			'platform.tenants.view',
			'platform.tenants.manage',
			'platform.impersonation.manage'
		],
		is_super_user: true,
		tenant_id: TEST_TENANT_ID,
		tenant_slug: TEST_TENANT_SLUG
	});
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/platform/tenants',
			status: 200,
			body: { has_more: false, tenants: [ACME] }
		},
		{ method: 'GET', path: `/api/v1/tenants/${ACME.id}`, status: 200, body: ACME },
		{
			method: 'GET',
			path: '/api/v1/tenants',
			status: 200,
			body: { has_more: false, tenants: [ACME] }
		},
		{
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: { users: MEMBERS, has_more: false, status_counts: { active: 3, inactive: 0, left: 0 } }
		},
		{
			method: 'GET',
			path: '/api/v1/roles',
			status: 200,
			body: { has_more: false, roles: ROLES, status_counts: { active: 3, inactive: 0 } }
		}
	]);
	await loadSettled(page, '/operator/tenants');
	await openCompany(page, 'Acme Pharma');
	await giveScopeReason(page);
	await page.waitForURL(/\/operator\/scope\/profile$/);
	// The landing was a client-side navigation, so nothing was waited for: wait for the profile's own
	// licence read to render, or it is counted against the next load.
	await expect(page.getByText('No drug licence yet')).toBeVisible();
});

test.describe('a page load asks Go for each thing once', () => {
	test('Team (/operator/scope/members): every read once, and nothing the tab already read a moment ago', async ({
		page
	}) => {
		const calls = await callsDuring(() => loadSettled(page, '/operator/scope/members'));
		// the server render: the caller's capabilities and the company, once each
		expect(count(calls, 'GET /auth/me/capabilities')).toBe(1);
		expect(count(calls, `GET /tenants/${ACME.id}`)).toBe(1);
		// the list, and the "manager left" flags: two reads, never a third (counts ride the list)
		expect(count(calls, 'GET /users?page_size=200')).toBe(1);
		expect(
			calls.filter((c) => c.startsWith('GET /users?') && c.includes('manager=left'))
		).toHaveLength(1);
		// the roles the rows name: once, though the pane and the detail both want them
		expect(count(calls, 'GET /roles')).toBe(1);
		// the look was read earlier in this tab (the tenants page and the scope entry): not asked again on this load
		expect(count(calls, 'GET /auth/me/preferences')).toBe(0);
		// no impersonation list: the indicator is the capabilities' held session (none while acting in a company), so
		// the list is read only under a held session
		expect(count(calls, 'GET /platform/impersonation/sessions')).toBe(0);
		// the bell's badge: one cheap read per load, never a poll
		expect(count(calls, 'GET /notifications/unread-count')).toBe(1);
		// and nothing else: capabilities, company, list, leavers, roles, the badge
		expect(calls, calls.join('\n')).toHaveLength(6);
	});

	test('Roles (/operator/scope/roles): the roles once, whoever shows them', async ({ page }) => {
		const calls = await callsDuring(() => loadSettled(page, '/operator/scope/roles'));
		expect(count(calls, 'GET /auth/me/capabilities')).toBe(1);
		expect(count(calls, `GET /tenants/${ACME.id}`)).toBe(1);
		expect(count(calls, 'GET /roles')).toBe(1);
		expect(count(calls, 'GET /auth/me/preferences')).toBe(0);
		expect(count(calls, 'GET /platform/impersonation/sessions')).toBe(0);
		expect(count(calls, 'GET /notifications/unread-count')).toBe(1);
		expect(calls, calls.join('\n')).toHaveLength(4);
	});

	test('five loads in a row: the look is read once for the tab, the badge once per load', async ({
		page
	}) => {
		const calls = await callsDuring(async () => {
			for (const path of [
				'/operator/scope/members',
				'/operator/scope/roles',
				'/operator/scope/members',
				'/operator/scope/roles',
				'/operator/scope/members'
			])
				await loadSettled(page, path);
		});
		expect(count(calls, 'GET /auth/me/preferences')).toBe(0);
		// the badge is read once per load (each load is a fresh document)
		expect(count(calls, 'GET /notifications/unread-count')).toBe(5);
	});

	test('the first load of a tab reads the look once', async ({ page, context }) => {
		// a new tab has nothing of the session read yet
		const fresh = await context.newPage();
		const calls = await callsDuring(() => loadSettled(fresh, '/operator/scope/members'));
		expect(count(calls, 'GET /auth/me/preferences')).toBe(1);
		await page.bringToFront();
	});
});
