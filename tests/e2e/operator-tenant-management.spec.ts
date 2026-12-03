import { expect, test, type Page } from './helpers/test';
import { expectCookiesGone } from './helpers/cookies';
import AxeBuilder from '@axe-core/playwright';
import { signInAsTier } from './helpers/sign-in';
import { resetMock, registerMocks, registerMock, listMockCalls } from './helpers/mock';
import { mintScopeCookie } from './helpers/scope-cookie';
import { giveScopeReason, openCompany, pickCompany } from './helpers/enter-scope';
import { settingsFixture } from '../unit/features/company-settings/fixtures';
import { fakeTenantDto, TEST_TENANT_ID, TEST_TENANT_SLUG } from './helpers/fake-jwt';
import { appOrigin } from './helpers/worker-ports';

/**
 * Operator-side tenant management e2e.
 *
 *   Positive:
 *     List renders rows + Register button respects platform.tenants.create
 *     Scope entry: cookie set, navigated to /operator/scope/profile, no slug in URL
 *     Exit scope: cookie cleared, back to /operator/tenants
 *     BFF auto-injects X-Tenant-Id for in-scope API calls
 *
 *   Negative:
 *     Tenants list 500: error alert with Retry
 *     Register form validation: missing fields, slug collision (409)
 *     Suspend without platform.tenants.manage: button hidden
 *     Scope POST without CSRF token rejected (403)
 *     Scope cookie missing on /operator/scope/profile: redirected to list
 *
 *   a11y:
 *     List page zero serious/critical violations
 */

const ACME = fakeTenantDto({
	id: '00000000-0000-4000-8000-0000000000a1',
	slug: 'acme-pharma',
	display_name: 'Acme Pharma',
	legal_name: 'Acme Pharma Pvt Ltd'
});
const BETA = fakeTenantDto({
	id: '00000000-0000-4000-8000-0000000000b1',
	slug: 'beta-meds',
	display_name: 'Beta Meds',
	legal_name: 'Beta Meds Ltd'
});

async function setupOperator(page: Page, opts?: { canManage?: boolean }) {
	const canManage = opts?.canManage ?? true;
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: canManage
			? ['platform.tenants.view', 'platform.tenants.create', 'platform.tenants.manage']
			: ['platform.tenants.view'],
		is_super_user: canManage,
		tenant_id: TEST_TENANT_ID,
		tenant_slug: TEST_TENANT_SLUG
	});
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/platform/tenants',
			status: 200,
			body: { tenants: [ACME, BETA], has_more: false }
		},
		{ method: 'GET', path: `/api/v1/tenants/${ACME.id}`, status: 200, body: ACME },
		// Slug lookup is now `GET /v1/tenants?slug=…` returning ListTenantsResponse.
		// The mock-server matches pathname only, so this fixture covers both
		// the slug-filter call (BFF scope endpoint) and any bare GET /v1/tenants.
		{ method: 'GET', path: '/api/v1/tenants', status: 200, body: { tenants: [ACME] } }
	]);
}

test.describe('Operator tenants list', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('renders tenant rows + register button (with platform.tenants.create)', async ({ page }) => {
		await setupOperator(page);
		await page.goto('/operator/tenants');

		// the page's h1 (the list pane is headed "Companies" too, one level down)
		await expect(
			page.getByRole('heading', { level: 1, name: 'Companies', exact: true })
		).toBeVisible();
		await expect(page.getByText('Acme Pharma').first()).toBeVisible();
		await expect(page.getByText('Beta Meds').first()).toBeVisible();
		await expect(page.getByRole('button', { name: /register tenant/i })).toBeVisible();
	});

	test('the search text stays out of the URL and Back brings it back', async ({ page }) => {
		await setupOperator(page);
		// Go filters (`q`, C3-3): a call with the text answers the matching companies only
		await registerMock({
			method: 'GET',
			path: '/api/v1/platform/tenants',
			query: { q: 'acme' },
			status: 200,
			body: { tenants: [ACME], has_more: false }
		});
		await page.goto('/operator/tenants');
		const box = page.getByRole('searchbox', { name: 'Filter companies' });
		await expect(page.getByText('Beta Meds').first()).toBeVisible();
		await box.fill('acme');
		await expect(page.getByText('Beta Meds')).toHaveCount(0);
		expect(page.url()).not.toContain('q=');
		expect(page.url()).not.toContain('acme');

		await openCompany(page, 'Acme Pharma');
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);
		await page.goBack();
		await page.waitForURL(/\/operator\/tenants/);
		await expect(page.getByRole('searchbox', { name: 'Filter companies' })).toHaveValue('acme');
	});

	test('list page has no critical/serious a11y violations', async ({ page }) => {
		await setupOperator(page);
		await page.goto('/operator/tenants');
		await expect(page.getByText('Acme Pharma').first()).toBeVisible();

		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
			.include('main')
			.analyze();
		const blocking = results.violations.filter(
			(v) => v.impact === 'critical' || v.impact === 'serious'
		);
		expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
	});

	test('list 500: shows error message in the table area', async ({ page }) => {
		await signInAsTier(page, {
			tier: 'platform-super',
			permissions: ['platform.tenants.view']
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/platform/tenants',
			status: 500,
			body: { error: 'internal_error', message: 'tenant list lookup failed' }
		});
		await page.goto('/operator/tenants');
		// DataTable surfaces the typed ServerError copy via its `error` prop (the shared
		// describer), not the server's message string (CLAUDE.md rule 12).
		await expect(
			page
				.locator('#main-content')
				.getByText(/something went wrong on our side/i)
				.first()
		).toBeVisible({
			timeout: 5000
		});
	});
});

test.describe('Register tenant — form validation', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('open + submit empty: per-field errors block submission', async ({ page }) => {
		await setupOperator(page);
		await page.goto('/operator/tenants');
		await page
			.locator('#main-content')
			.getByRole('button', { name: /register tenant/i })
			.click();

		// Drawer opens — h2 inside the drawer
		await expect(page.getByRole('heading', { level: 2, name: 'Register tenant' })).toBeVisible();

		// Submit empty form via the drawer footer button (form= attribute scopes it)
		await page.locator('button[type="submit"][form="register-tenant-form"]').click();

		// TextField marks empty required inputs aria-invalid on submit attempt
		await expect(page.locator('input[aria-invalid="true"]').first()).toBeVisible({
			timeout: 3000
		});
	});

	test('slug collision: Go returns 409 → form surfaces error banner', async ({ page }) => {
		await setupOperator(page);
		await registerMock({
			method: 'POST',
			path: '/api/v1/tenants',
			status: 409,
			body: { error: 'slug_exists', message: 'A tenant with this slug already exists' }
		});

		await page.goto('/operator/tenants');
		await page.getByRole('button', { name: /register tenant/i }).click();

		const form = page.locator('#register-tenant-form');
		await form.getByLabel('Slug').fill('duplicate-slug');
		await form.getByLabel('Legal name').fill('Duplicate Pharma Pvt Ltd');
		await form.getByLabel('Display name').fill('Duplicate');
		await form.getByLabel('First name').fill('Admin');
		await form.getByLabel('Last name').fill('User');
		await form.getByLabel('Email').fill('admin@duplicate.test');
		await form.getByLabel('Initial password').fill('SuperSecret1!');
		// Footer submit button (last in DOM, scoped to drawer)
		await page.locator('button[type="submit"][form="register-tenant-form"]').click();

		// Form-level banner: the fixed conflict line, never Go's own text
		await expect(page.getByText(/conflicts with the current state/i).first()).toBeVisible({
			timeout: 5000
		});
		await expect(page.getByText(/slug.*exists/i)).toHaveCount(0);
		// The drawer renders the error itself, so the mutation opts out of the global toast.
		await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
	});
});

/** A role id the mock answers 404 after a delay: the pane's loading state is on screen meanwhile. */
const PENDING_ROLE_ID = '00000000-0000-4000-8000-0000000000f1';

test.describe('Loading + feedback canon', () => {
	// The skeleton test holds a request open with page.route. In WebKit a page.route misses the requests of a page a
	// service worker controls, so the worker is blocked in this describe (the other describes keep it).
	test.use({ serviceWorkers: 'block' });

	test.beforeEach(async () => {
		await resetMock();
	});

	test('skeleton renders while settings layout fetches tenant', async ({ page }) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin']
		});
		// /settings/tenant/* is now SSR-loaded (no client pending state).
		// Exercise the skeleton canon on a TanStack-backed detail route and
		// hold the browser's query open so the pending branch is observable.
		await registerMocks([
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } },
			{
				method: 'GET',
				path: `/api/v1/roles/${PENDING_ROLE_ID}`,
				status: 404,
				body: { error: 'role_not_found' }
			}
		]);
		await page.route(`**/api/v1/roles/${PENDING_ROLE_ID}`, async (route) => {
			await new Promise((r) => setTimeout(r, 2000));
			await route.continue();
		});
		await page.goto(`/settings/roles/${PENDING_ROLE_ID}`);
		await expect(
			page
				.getByRole('status')
				.filter({ hasText: /loading/i })
				.first()
		).toBeVisible({ timeout: 3000 });
	});
});

test.describe('Operator scope flow', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('entering scope: cookie set, redirected to profile, no slug in URL', async ({ page }) => {
		await setupOperator(page);
		await page.goto('/operator/tenants');
		await openCompany(page, 'Acme Pharma');
		await giveScopeReason(page);

		await page.waitForURL(/\/operator\/scope\/profile$/);

		const u = new URL(page.url());
		expect(u.pathname).toBe('/operator/scope/profile');
		expect(u.search).toBe('');
		expect(page.url()).not.toContain('acme-pharma');
		expect(page.url()).not.toContain('00000000-0000-4000-8000-0000000000a1');

		await expect(page.getByRole('heading', { level: 1, name: 'Acme Pharma' })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Profile' })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Members' })).toBeVisible();

		const cookies = await page.context().cookies();
		const scopeCookie = cookies.find((c) => c.name === 'lk_op_tenant');
		expect(scopeCookie).toBeDefined();
		expect(scopeCookie?.httpOnly).toBe(true);
	});

	test('exit context clears the cookie and returns to the tenants list', async ({ page }) => {
		await setupOperator(page);
		await page.goto('/operator/tenants');
		await openCompany(page, 'Acme Pharma');
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);

		await page.getByRole('button', { name: /exit context/i }).click();
		await page.waitForURL(/\/operator\/tenants$/);

		await expectCookiesGone(page.context(), ['lk_op_tenant']);
		// The list the Exit lands on has its rows (the cache clear used to run after the navigation
		// and leave this on a spinner).
		await expect(page.getByText('Acme Pharma').first()).toBeVisible();
		await expect(page.getByText('Beta Meds').first()).toBeVisible();
	});

	test('BFF auto-injects X-Tenant-Id for in-scope API calls', async ({ page }) => {
		await setupOperator(page);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } },
			{
				method: 'GET',
				path: `/api/v1/tenants/${ACME.id}/audit/events`,
				status: 200,
				body: { events: [], has_more: false }
			}
		]);
		await page.goto('/operator/tenants');
		await openCompany(page, 'Acme Pharma');
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);
		await page.getByRole('link', { name: 'Members' }).click();
		await page.waitForURL(/\/operator\/scope\/members$/);
		// the scope page's heading (the Team list pane is headed "Team" too)
		await expect(
			page.getByRole('heading', { level: 2, name: 'Team', exact: true }).first()
		).toBeVisible();
		// The heading renders before the list's own client query reaches Go: wait for that call, do not race it.
		await expect
			.poll(async () =>
				(await listMockCalls()).some((c) => c.path === '/api/v1/users' && c.method === 'GET')
			)
			.toBe(true);

		const calls = await listMockCalls();
		const usersCall = calls.find((c) => c.path === '/api/v1/users' && c.method === 'GET');
		expect(usersCall).toBeDefined();
		expect(usersCall?.['x-tenant-id']).toBe(ACME.id);
		expect(usersCall?.authorization).toMatch(/^Bearer /);
		// Positive control: the header really is recorded for scoped calls.
		expect(calls.some((c) => c['x-tenant-id'] === ACME.id)).toBe(true);
	});

	test('in a company at 1280 x 720, "Add member" takes its click (nothing of the page lies over it, HP-15)', async ({
		page
	}) => {
		// the live suite's viewport (Desktop Chrome): the scope's header and section nav above the Team app
		await page.setViewportSize({ width: 1280, height: 720 });
		await setupOperator(page);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } }
		]);
		await page.goto('/operator/tenants');
		await openCompany(page, 'Acme Pharma');
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);
		await page.goto('/operator/scope/members');
		await page.waitForSelector('html[data-hydrated="true"]');
		// the sheet's host gets the room left under the scope's header: the frame is not collapsed to its border
		const frame = await page.locator('[data-slot="app-frame"]').boundingBox();
		expect(frame!.height).toBeGreaterThan(100);
		// a real click: Playwright refuses it when another element would receive it
		await page.getByRole('button', { name: 'Add member' }).click({ timeout: 5_000 });
		await expect(page.getByRole('dialog')).toBeVisible();
	});

	test('a browser-supplied X-Tenant-Id is ignored: Go sees the cookie tenant', async ({ page }) => {
		await setupOperator(page);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } }
		]);
		await page.goto('/operator/tenants');
		await openCompany(page, 'Acme Pharma');
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);

		const spoofed = '99999999-9999-4999-8999-999999999999';
		const status = await page.evaluate(async (id) => {
			const r = await window.specFetch('/api/v1/users', { headers: { 'X-Tenant-Id': id } });
			return r.status;
		}, spoofed);
		expect(status).toBe(200);

		const calls = await listMockCalls();
		const users = calls.filter((c) => c.path === '/api/v1/users');
		expect(users.length).toBeGreaterThan(0);
		expect(users.every((c) => c['x-tenant-id'] === ACME.id)).toBe(true);
		expect(calls.some((c) => c['x-tenant-id'] === spoofed)).toBe(false);
	});

	test('an encoded ../ path never reaches Go outside /api/v1/', async ({ page }) => {
		await setupOperator(page);
		const resp = await page.request.get('/api/..%2F..%2Fdebug');
		expect([400, 404]).toContain(resp.status());
		const calls = await listMockCalls();
		expect(calls.some((c) => c.path.includes('debug'))).toBe(false);
	});

	test('a tampered scope cookie fails closed and stays closed: 409 every time, no upstream call, cookie kept', async ({
		page,
		context
	}) => {
		await setupOperator(page);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } }
		]);
		// The list's own first query runs just after hydration: let it finish BEFORE the cookie is
		// tampered with, or that query is the one that meets the bad cookie and the app leaves the
		// context itself (clearing it), which is a different test.
		const listed = page.waitForResponse((r) => r.url().includes('/api/v1/platform/tenants'));
		await page.goto('/operator/tenants');
		await listed;
		await context.addCookies([{ name: 'lk_op_tenant', value: 'e30.tampered', url: appOrigin() }]);
		for (let i = 0; i < 2; i++) {
			const out = await page.evaluate(async () => {
				const r = await window.specFetch('/api/v1/users');
				return { status: r.status, body: (await r.json()) as { error: string } };
			});
			expect(out.status).toBe(409);
			expect(out.body.error).toBe('scope_invalid');
		}
		const calls = await listMockCalls();
		expect(calls.filter((c) => c.path === '/api/v1/users')).toHaveLength(0);
		const cookies = await context.cookies();
		expect(cookies.find((c) => c.name === 'lk_op_tenant')).toBeDefined();
	});

	test('an expired (validly signed) scope fails closed with 409; an unexpired one is accepted', async ({
		page,
		context
	}) => {
		await setupOperator(page);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } }
		]);
		await page.goto('/operator/tenants');
		const scope = { id: ACME.id, slug: ACME.slug, display_name: ACME.display_name };
		const probe = () => page.evaluate(async () => (await window.specFetch('/api/v1/users')).status);

		// Positive control: the helper really mints a cookie the app accepts.
		await context.addCookies([
			{ name: 'lk_op_tenant', value: mintScopeCookie(scope, 600), url: appOrigin() }
		]);
		// The page must show the context the cookie names (its fingerprint is in the page data).
		// Let the reloaded page's own first list query finish too: it fires just after hydration and
		// would otherwise reach Go between the call-count snapshot below and its check.
		const listed = page.waitForResponse((r) => r.url().includes('/api/v1/platform/tenants'));
		await page.reload();
		await listed;
		// A client navigation just after the list response re-fires the page's own calls; let it finish, or an expiring
		// cookie meets it and the page navigates away under the probe (Firefox: "NetworkError when attempting to fetch").
		await page.waitForLoadState('networkidle');
		expect(await probe()).toBe(200);
		expect((await listMockCalls()).at(-1)?.['x-tenant-id']).toBe(ACME.id);

		await context.addCookies([
			{ name: 'lk_op_tenant', value: mintScopeCookie(scope, -60), url: appOrigin() }
		]);
		const before = (await listMockCalls()).length;
		expect(await probe()).toBe(409);
		expect(await listMockCalls()).toHaveLength(before);
	});

	test('scope cookie vanishes while in the scope tree: calls get 409 scope_changed, no Go call, SPA returns to the tenant list', async ({
		page,
		context
	}) => {
		await setupOperator(page);
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } },
			{
				method: 'GET',
				path: `/api/v1/tenants/${ACME.id}/audit/events`,
				status: 200,
				body: { events: [], has_more: false }
			}
		]);
		await page.goto('/operator/tenants');
		await openCompany(page, 'Acme Pharma');
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);
		await page.getByRole('link', { name: 'Members' }).click();
		await page.waitForURL(/\/operator\/scope\/members$/);
		// the scope page's heading (the Team list pane is headed "Team" too)
		await expect(
			page.getByRole('heading', { level: 2, name: 'Team', exact: true }).first()
		).toBeVisible();

		// Wait for the list's own data first: clearCookies({ name }) clears ALL cookies and re-adds the rest, so a list
		// call still in flight would leave without cookies, get a 401 and bounce the app to /signin.
		await expect(
			page.getByRole('heading', { level: 2, name: 'No team members yet' })
		).toBeVisible();
		await context.clearCookies({ name: 'lk_op_tenant' });
		const before = (await listMockCalls()).length;

		// Proxy rule: a page that shows a tenant context never reaches Go once the cookie is gone.
		const out = await page.evaluate(async () => {
			const r = await window.specFetch('/api/v1/users');
			return { status: r.status, body: (await r.json()) as { error: string } };
		});
		expect(out.status).toBe(409);
		expect(out.body.error).toBe('scope_changed');
		expect(await listMockCalls()).toHaveLength(before);

		// SPA rule: a real client-side refetch inside the scope tree bounces to the list.
		await page.getByRole('link', { name: 'Activity' }).click();
		await page.waitForURL(/\/operator\/tenants$/);
		// the list it returned to has loaded: its reads end inside this test (a client-side navigation leaves the
		// teardown's network-idle wait nothing to wait for, so in WebKit they reached the mock after the next test's reset)
		await expect(page.getByText('Acme Pharma').first()).toBeVisible();
		const activityCalls = (await listMockCalls()).filter((c) => c.path.endsWith('/audit/events'));
		expect(activityCalls).toHaveLength(0);
	});

	test('direct visit to /operator/scope/profile without scope cookie: redirected to list', async ({
		page
	}) => {
		await setupOperator(page);
		// Navigate directly — no scope cookie yet
		await page.goto('/operator/scope/profile');
		await page.waitForURL(/\/operator\/tenants$/);
	});

	test('hand-written unsigned scope cookie is ignored: id never sent upstream', async ({
		page,
		context
	}) => {
		await setupOperator(page);
		// Let the signed-in page finish its own requests first: a request of the OPEN page that
		// meets the forged cookie is (rightly) answered by the scope guard with a hard navigation to
		// /operator/tenants, which would abort the goto below.
		await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
		await page.waitForLoadState('networkidle');
		const forgedId = '99999999-9999-4999-8999-999999999999';
		await context.addCookies([
			{
				name: 'lk_op_tenant',
				value: JSON.stringify({ id: forgedId, slug: 'evil', display_name: 'Evil' }),
				url: appOrigin()
			}
		]);
		// Guard against a vacuous pass: the forged cookie must really be in the jar.
		expect((await context.cookies()).some((c) => c.name === 'lk_op_tenant')).toBe(true);
		await page.goto('/operator/scope/profile');
		await page.waitForURL(/\/operator\/tenants$/);
		const calls = await listMockCalls();
		expect(calls.some((c) => c.path.includes(forgedId) || c['x-tenant-id'] === forgedId)).toBe(
			false
		);
	});

	test('an invalid scope cookie is cleared on any navigation outside /operator/scope', async ({
		page,
		context
	}) => {
		await setupOperator(page);
		// Planted behind a live page's back the cookie is "another tab changed the context": the page reloads and
		// aborts the navigation below (net::ERR_ABORTED under load). Leave the page first.
		await page.goto('about:blank');
		await context.addCookies([
			{ name: 'lk_op_tenant', value: 'tampered.signature', url: appOrigin() }
		]);
		await page.goto('/home');
		await expect(page).toHaveURL(/\/home$/);
		// Cleared server-side, so a failed client-side scope exit cannot loop on 409s.
		await expectCookiesGone(context, ['lk_op_tenant']);
	});
});

test.describe('CSRF protection', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('scope POST without CSRF token is rejected by the BFF (403)', async ({ page }) => {
		await setupOperator(page);
		await page.goto('/operator/tenants');
		const status = await page.evaluate(async () => {
			const resp = await window.specFetch('/api/operator/scope', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ slug: 'acme-pharma' })
			});
			return resp.status;
		});
		expect(status).toBe(403);
	});

	test('scope POST with mismatched CSRF token: 403', async ({ page }) => {
		await setupOperator(page);
		await page.goto('/operator/tenants');
		const status = await page.evaluate(async () => {
			const resp = await window.specFetch('/api/operator/scope', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'x-csrf-token': 'wrong-token' },
				body: JSON.stringify({ slug: 'acme-pharma' })
			});
			return resp.status;
		});
		expect(status).toBe(403);
	});
});

test.describe('Lifecycle: platform-tenant guard', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('platform tenant: lifecycle mutations hidden (immutable per backend invariant)', async ({
		page
	}) => {
		const PLATFORM = fakeTenantDto({
			id: '00000000-0000-4000-8000-0000000000c1',
			slug: 'platform',
			display_name: 'LeadKart',
			legal_name: 'LeadKart Platform Pvt Ltd'
		});
		await signInAsTier(page, {
			tier: 'platform-super',
			permissions: ['platform.tenants.view', 'platform.tenants.manage'],
			is_super_user: true,
			tenant_id: TEST_TENANT_ID,
			tenant_slug: TEST_TENANT_SLUG
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/platform/tenants',
				status: 200,
				body: { tenants: [PLATFORM], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/tenants/${PLATFORM.id}`, status: 200, body: PLATFORM },
			// Slug lookup → `GET /v1/tenants?slug=…` returning ListTenantsResponse.
			{
				method: 'GET',
				path: '/api/v1/tenants',
				status: 200,
				body: { tenants: [PLATFORM] }
			},
			// the company's settings page reads its business rules beside the lifecycle (W6b operator read)
			{
				method: 'GET',
				path: '/api/v1/company/commerce-settings',
				status: 200,
				body: settingsFixture()
			}
		]);
		await page.goto('/operator/tenants');
		// a row opens the company beside the list; "Open company" is the one entry
		await openCompany(page, PLATFORM.display_name);
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);
		await page.getByRole('link', { name: 'Settings' }).click();
		await page.waitForURL(/\/operator\/scope\/settings$/);

		// "Lifecycle mutations are locked" message visible; action buttons hidden
		await expect(page.getByText(/locked for the platform tenant/i)).toBeVisible();
		await expect(page.getByRole('button', { name: /^suspend$/i })).toHaveCount(0);
	});

	// Go refuses a session into the platform tenant (422 impersonation_invalid, G2o): no action is offered.
	test('platform tenant: no impersonation on its list row or its profile page; a company still has it', async ({
		page
	}) => {
		const PLATFORM = fakeTenantDto({
			id: '00000000-0000-4000-8000-0000000000c1',
			slug: 'platform',
			display_name: 'LeadKart',
			legal_name: 'LeadKart Platform Pvt Ltd'
		});
		await signInAsTier(page, {
			tier: 'platform-super',
			permissions: ['platform.tenants.view', 'platform.impersonation.manage'],
			is_super_user: true,
			tenant_id: TEST_TENANT_ID,
			tenant_slug: TEST_TENANT_SLUG
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/platform/tenants',
				status: 200,
				body: { tenants: [PLATFORM, ACME], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/tenants/${PLATFORM.id}`, status: 200, body: PLATFORM },
			{ method: 'GET', path: '/api/v1/tenants', status: 200, body: { tenants: [PLATFORM] } }
		]);
		await page.goto('/operator/tenants');
		// the actions are the open company's (its detail beside the list), not the rows'
		await pickCompany(page, ACME.display_name);
		await expect(
			page.getByTestId('company-detail').getByRole('button', { name: 'Impersonate' })
		).toBeVisible();
		await pickCompany(page, PLATFORM.display_name);
		await expect(
			page.getByTestId('company-detail').getByRole('button', { name: 'Impersonate' })
		).toHaveCount(0);

		await page.getByRole('button', { name: 'Open company' }).click();
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);
		await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
		await expect(page.getByRole('button', { name: /impersonate/i })).toHaveCount(0);
	});
});
