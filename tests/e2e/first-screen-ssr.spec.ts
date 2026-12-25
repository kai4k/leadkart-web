import { expect, test, type Page } from './helpers/test';
import { HOME_GREETING, signInAsTier, type SignInOpts } from './helpers/sign-in';
import { listMockCalls, registerMock, registerMocks } from './helpers/mock';
import {
	fakeAccessToken,
	fakeLoginResponse,
	fakeRefreshToken,
	fakeUserDto,
	TEST_TENANT_ID,
	TEST_TENANT_SLUG
} from './helpers/fake-jwt';
import { ACME } from './helpers/enter-scope';
import { mintScopeCookie } from './helpers/scope-cookie';
import { currentFingerprint, SCOPE_CONTEXT_HEADER } from './helpers/scope-fingerprint';
import { appOrigin } from './helpers/worker-ports';
import { NO_LEAVER_REPORTS } from './helpers/member-reads';
import { fake, fakeLead, fakePage, fakeRole } from '../support/fake/playwright.ts';
import { ActivityTargetsResponse } from '../../src/lib/api/generated/contract/analytics';

/**
 * The first screen comes in the server's HTML (`src/lib/api/first-screen.ts`, owner 2026-12-10): Home's summary and
 * the open Leads view's first page are read by the page's load through the BFF, so the content is in the document,
 * and the browser replays those answers while it hydrates (no second read). A read the server could not make (Go
 * down, a refusal) leaves the page as it was before: it renders, and the page's own query reads it.
 */

const OWNER: SignInOpts = { tier: 'tenant-admin', permissions: ['tenant.admin'] };
const SUMMARY = '/api/v1/home/summary';
const LEADS = '/api/v1/crm/leads';

const calls = async (path: string) => (await listMockCalls()).filter((c) => c.path === path).length;

test.describe('the first screen in the server HTML', () => {
	test("Home's summary is in the document, and the browser does not read it again", async ({
		page
	}) => {
		await signInAsTier(page, OWNER);
		await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();

		const html = await (await page.request.get('/home')).text();
		// rendered, not only the answer Kit inlines for the hydration: the date line and a card
		expect(html).toMatch(/>[^<]*· Shree Lifecare</);
		expect(html).toContain('data-widget="today"');
		// the toaster comes after the page has started; its announcer is in the document from the start (M12)
		expect(html).toMatch(/<div role="status" aria-live="polite"[^>]*data-slot="toast-announcer"/);

		const before = await calls(SUMMARY);
		await page.goto('/home');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expect(page.locator('[data-widget="today"]')).toBeVisible();
		// the server's read only: the hydration replayed it
		expect(await calls(SUMMARY)).toBe(before + 1);
	});

	test("Home's document goes out compressed, as the browser accepts (server.ts, I-5)", async ({
		page
	}) => {
		await signInAsTier(page, OWNER);
		await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();

		for (const encoding of ['br', 'gzip']) {
			const response = await page.request.get('/home', {
				headers: { 'accept-encoding': encoding }
			});
			expect(response.headers()['content-encoding']).toBe(encoding);
			expect(await response.text()).toContain('data-widget="today"');
		}
	});

	test("the open Leads view's first page is in the document", async ({ page }) => {
		await signInAsTier(page, OWNER);
		const lead = fakeLead({ tenant_id: TEST_TENANT_ID, contact_name: 'Mahalaxmi Medical Hall' });
		await registerMock({
			method: 'GET',
			path: LEADS,
			status: 200,
			body: fakePage(() => lead, 1, { sort: 'created:desc' })
		});

		const html = await (await page.request.get('/leads/all')).text();
		expect(html).toContain('>Mahalaxmi Medical Hall<');

		const before = await calls(LEADS);
		await page.goto('/leads/all');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expect(page.getByTestId('leads-list').getByText('Mahalaxmi Medical Hall')).toBeVisible();
		expect(await calls(LEADS)).toBe(before + 1);
	});

	test.describe('a read keyed by the month', () => {
		// The server's month is the real one, so the browser's clock has to be too.
		test.use({ fixedClock: 'off' });

		test('the activity targets of the month are in the document', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['reports.performance.view']
			});
			const path = '/api/v1/analytics/activity-targets';
			await registerMock({
				method: 'GET',
				path,
				status: 200,
				body: fake(ActivityTargetsResponse, {
					members: [
						{
							membership_id: TEST_TENANT_ID,
							name: 'Anita Sharma',
							reports_to: '',
							depth: 0,
							targets: {},
							achieved: {},
							can_set: false,
							version: 0
						}
					]
				})
			});

			const html = await (await page.request.get('/reports/activity-targets/month')).text();
			expect(html).toContain('>Anita Sharma<');

			const before = await calls(path);
			await page.goto('/reports/activity-targets/month');
			await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
			await expect(
				page.getByTestId('activity-targets-list').getByText('Anita Sharma')
			).toBeVisible();
			expect(await calls(path)).toBe(before + 1);
		});
	});

	for (const [what, status, error] of [
		['Go is down', 503, 'upstream_unavailable'],
		['the session is refused', 401, 'unauthorized'],
		['the read is forbidden', 403, 'forbidden']
	] as const) {
		test(`when ${what} for the server's read, Home still renders and its own query reads the summary`, async ({
			page
		}) => {
			await signInAsTier(page, OWNER);
			// the server's read is refused once; the browser's own read then answers
			await registerMocks([
				{ method: 'GET', path: SUMMARY, status, body: { error, message: what }, times: 1 }
			]);

			const before = await calls(SUMMARY);
			const response = await page.goto('/home');
			expect(response?.status()).toBe(200);
			await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
			await expect(page.locator('[data-widget="today"]')).toBeVisible();
			// the server's refused read, then the page's own
			expect(await calls(SUMMARY)).toBeGreaterThanOrEqual(before + 2);
		});
	}
});

const MEMBER = fakeUserDto({
	membership_id: '00000000-0000-4000-8000-000000000e01',
	tenant_id: TEST_TENANT_ID,
	first_name: 'Kavita',
	last_name: 'Deshpande'
});
const ROLE = fakeRole({
	id: '00000000-0000-4000-8000-000000000e02',
	tenant_id: TEST_TENANT_ID,
	name: 'Zonal Sales Head',
	hierarchy_level: 5
});
const PEOPLE_ADMIN: SignInOpts = {
	tier: 'tenant-admin',
	permissions: ['identity.users.view', 'identity.users.manage', 'identity.roles.view']
};

/** Team and Roles, table-driven: the list in the document, read once; a refused server read, then the page's own. */
const LISTS = [
	{
		name: 'Team',
		path: '/settings/users',
		shown: 'Kavita Deshpande',
		// the members list, not the "manager left" read beside it
		isListRead: (c: { path: string; query: string }) =>
			c.path === '/api/v1/users' && !c.query.includes('manager=left'),
		listPath: '/api/v1/users',
		visible: (page: Page) => page.getByRole('button', { name: /Kavita Deshpande/ }).first()
	},
	{
		name: 'Roles',
		path: '/settings/roles',
		shown: 'Zonal Sales Head',
		isListRead: (c: { path: string }) => c.path === '/api/v1/roles',
		listPath: '/api/v1/roles',
		visible: (page: Page) => page.getByText('Zonal Sales Head').first()
	}
] as const;

async function peopleLists() {
	await registerMocks([
		// the Team page also reads who reports to a leaver from the same path, beside the list and at the same time: its
		// own answer (a query fixture wins), so a test's one-time 503 for the list is taken by the list and not by it
		NO_LEAVER_REPORTS,
		{
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: { users: [MEMBER], has_more: false, status_counts: { active: 1, inactive: 0, left: 0 } }
		},
		{
			method: 'GET',
			path: '/api/v1/roles',
			status: 200,
			body: { has_more: false, roles: [ROLE], status_counts: { active: 1, inactive: 0 } }
		}
	]);
}

const listReads = async (isListRead: (c: { path: string; query: string }) => boolean) =>
	(await listMockCalls()).filter(isListRead).length;

test.describe('the stable lists in the server HTML (M9)', () => {
	for (const list of LISTS) {
		test(`${list.name}: the list is in the document, and the browser does not read it again`, async ({
			page
		}) => {
			await signInAsTier(page, PEOPLE_ADMIN);
			await peopleLists();
			expect(await (await page.request.get(list.path)).text()).toContain(list.shown);

			const before = await listReads(list.isListRead);
			await page.goto(list.path);
			await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
			await expect(list.visible(page)).toBeVisible();
			expect(await listReads(list.isListRead)).toBe(before + 1);
		});

		test(`${list.name}: when Go is down for the server's read, the page renders and reads the list itself`, async ({
			page
		}) => {
			await signInAsTier(page, PEOPLE_ADMIN);
			await peopleLists();
			await registerMock({
				method: 'GET',
				path: list.listPath,
				status: 503,
				body: { error: 'upstream_unavailable', message: 'Go is down' },
				times: 1
			});
			const before = await listReads(list.isListRead);
			const response = await page.goto(list.path);
			expect(response?.status()).toBe(200);
			await expect(list.visible(page)).toBeVisible();
			expect(await listReads(list.isListRead)).toBeGreaterThanOrEqual(before + 2);
		});
	}

	test("a browser clock an hour ahead of the server's still reads the list once (M8)", async ({
		page,
		context
	}) => {
		await signInAsTier(page, PEOPLE_ADMIN);
		await peopleLists();
		await context.clock.setSystemTime(Date.now() + 60 * 60 * 1000);
		const before = await listReads(LISTS[1].isListRead);
		await page.goto('/settings/roles');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expect(LISTS[1].visible(page)).toBeVisible();
		expect(await listReads(LISTS[1].isListRead)).toBe(before + 1);
	});
});

/**
 * The server's read is the browser's read moved into the BFF: it gains no authority (security review M5). What the
 * page request carries never reaches Go; the operator's scope comes from the signed cookie only; a renewal during the
 * read rotates the session once.
 */
test.describe('the server read carries only what the BFF writes', () => {
	test('a forged Authorization or tenant header on the page request never reaches Go', async ({
		page,
		context
	}) => {
		await signInAsTier(page, OWNER);
		await registerMock({
			method: 'GET',
			path: LEADS,
			status: 200,
			body: { items: [], has_more: false, sort: 'created:desc' }
		});
		const access = (await context.cookies()).find((c) => c.name === 'lk_access')?.value;
		expect(access).toBeTruthy();

		const before = (await listMockCalls()).length;
		const response = await page.request.get('/leads/all', {
			headers: {
				Authorization: 'Bearer forged.token.value',
				'X-Tenant-Id': ACME.id,
				'X-Tenant-Scope-Reason': 'forged reason'
			}
		});
		expect(response.status()).toBe(200);
		const reads = (await listMockCalls()).slice(before).filter((c) => c.path === LEADS);
		expect(reads).toHaveLength(1);
		expect(reads[0]!.authorization).toBe(`Bearer ${access}`);
		expect(reads[0]!['x-tenant-id']).toBeNull();
		expect(reads[0]!['x-tenant-scope-reason']).toBeNull();
	});

	test.describe('inside an operator scope', () => {
		const REASON = 'Customer support request: first screen review';

		async function inScope(page: Page, tamper = false) {
			await signInAsTier(page, {
				tier: 'platform-super',
				permissions: ['platform.tenants.view', 'platform.tenants.manage'],
				is_super_user: true,
				tenant_id: TEST_TENANT_ID,
				tenant_slug: TEST_TENANT_SLUG
			});
			await registerMocks([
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
					body: { users: [], has_more: false, status_counts: { active: 0, inactive: 0, left: 0 } }
				},
				{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } }
			]);
			const value = mintScopeCookie(
				{ id: ACME.id, slug: ACME.slug, display_name: ACME.display_name },
				600,
				undefined,
				REASON
			);
			// planted behind the page's back: leave it first (another tab changing the context reloads a live page)
			await page.goto('about:blank');
			await page.context().addCookies([
				{
					name: 'lk_op_tenant',
					value: tamper ? `${value.slice(0, -2)}xx` : value,
					url: appOrigin()
				}
			]);
		}

		test("the server's read goes into the cookie's company, with the cookie's reason", async ({
			page
		}) => {
			await inScope(page);
			const before = (await listMockCalls()).length;
			expect((await page.request.get('/operator/scope/members')).status()).toBe(200);
			const reads = (await listMockCalls()).slice(before).filter((c) => c.path === '/api/v1/users');
			expect(reads.length).toBeGreaterThan(0);
			for (const read of reads) {
				expect(read['x-tenant-id']).toBe(ACME.id);
				expect(read['x-tenant-scope-reason']).toBe(REASON);
			}
		});

		test('a tampered scope cookie: the scope layout sends the page back to Companies, and nothing is read from Go', async ({
			page
		}) => {
			await inScope(page, true);
			const before = (await listMockCalls()).length;
			const response = await page.request.get('/operator/scope/members', { maxRedirects: 0 });
			expect(response.status()).toBe(303);
			expect(response.headers()['location']).toBe('/operator/tenants');
			const reads = (await listMockCalls())
				.slice(before)
				.filter((c) => c.path === '/api/v1/users' || c.path === '/api/v1/roles');
			expect(reads).toEqual([]);
		});

		test('a tampered scope cookie: the proxy itself refuses a read with 409 scope_invalid, and Go hears nothing', async ({
			page
		}) => {
			await inScope(page, true);
			const before = (await listMockCalls()).length;
			const response = await page.request.get('/api/v1/users', {
				headers: { [SCOPE_CONTEXT_HEADER]: await currentFingerprint(page.context()) }
			});
			expect(response.status()).toBe(409);
			expect((await response.json()).error).toBe('scope_invalid');
			expect(
				(await listMockCalls()).slice(before).filter((c) => c.path === '/api/v1/users')
			).toEqual([]);
		});
	});

	test('Go refusing the access token during the read: one renewal, one Set-Cookie per session cookie', async ({
		page
	}) => {
		await signInAsTier(page, OWNER);
		const access = fakeAccessToken({ jti: 'first-screen-renewed' });
		const refresh = fakeRefreshToken('first-screen-family');
		await registerMocks([
			{
				method: 'GET',
				path: LEADS,
				status: 200,
				body: { items: [], has_more: false, sort: 'created:desc' }
			},
			{
				method: 'POST',
				path: '/api/v1/auth/refresh',
				status: 200,
				body: { ...fakeLoginResponse(), access_token: access, refresh_token: refresh }
			}
		]);
		// Go's authn middleware refuses the first read with its challenge; the replay answers
		await registerMock({
			method: 'GET',
			path: LEADS,
			status: 401,
			headers: { 'www-authenticate': 'Bearer' },
			body: { error: 'unauthenticated' },
			times: 1
		});

		const before = (await listMockCalls()).length;
		const response = await page.request.get('/leads/all');
		expect(response.status()).toBe(200);
		const calls = (await listMockCalls()).slice(before);
		expect(
			calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/auth/refresh')
		).toHaveLength(1);
		const setCookies = response
			.headersArray()
			.filter((h) => h.name.toLowerCase() === 'set-cookie')
			.map((h) => h.value);
		const named = (name: string) => setCookies.filter((c) => c.startsWith(`${name}=`));
		expect(named('lk_access')).toHaveLength(1);
		expect(named('lk_access')[0]).toContain(`lk_access=${access}`);
		expect(named('lk_refresh')).toHaveLength(1);
		expect(named('lk_refresh')[0]).toContain(`lk_refresh=${refresh}`);
	});
});
