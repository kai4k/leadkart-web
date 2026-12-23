import { expect, test, type BrowserContext, type Page } from './helpers/test';
import { expectCookiesGone, expireAccessCookie } from './helpers/cookies';
import {
	fakeAccessToken,
	fakeLoginResponse,
	fakeRefreshToken,
	fakeUserDto,
	TEST_MEMBERSHIP_ID
} from './helpers/fake-jwt';
import { listMockCalls, registerMock, resetMock } from './helpers/mock';
import { HOME_GREETING, signInAsTier } from './helpers/sign-in';
import { appOrigin } from './helpers/worker-ports';
import { currentFingerprint, SCOPE_CONTEXT_HEADER } from './helpers/scope-fingerprint';

/**
 * Session refresh + logout through the BFF.
 *
 * The refresh cookie lives on Path=/, so the (app) layout, the /api proxy
 * and /auth/logout all receive it. These specs prove the whole chain:
 * expired access cookie → silent refresh, logout revokes on Go, a rejected
 * refresh token ends the session.
 */

// Go's authn middleware 401: WWW-Authenticate header + `unauthenticated` body.
const EXPIRED_HEADERS = { 'www-authenticate': 'Bearer' };
// A real Go route that takes a POST (the proxy path under test is generic).
const ROLE_ID = '00000000-0000-4000-8000-0000000000d1';
const EXPIRED_BODY = { error: 'unauthenticated' };
/** Go's real refusal of a refresh token (internal/identity/ports/http.go handleRefresh): 401 `refresh_rejected`, with a `reason` for three arms only. */
const refreshRejectedBody = (reason?: string) => ({
	type: 'https://leadkart.api/errors/refresh_rejected',
	title: 'Unauthorized',
	status: 401,
	error: 'refresh_rejected',
	...(reason === undefined ? {} : { reason })
});

const REFRESHED_ACCESS = fakeAccessToken({ jti: 'refreshed-jti' });
const REFRESHED_REFRESH = fakeRefreshToken('refreshed-family');

async function cookieValue(context: BrowserContext, name: string): Promise<string | undefined> {
	return (await context.cookies()).find((c) => c.name === name)?.value;
}

test.describe('session refresh', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('expired access token is refreshed silently and the page still loads', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 200,
			body: {
				...fakeLoginResponse(),
				access_token: REFRESHED_ACCESS,
				refresh_token: REFRESHED_REFRESH
			}
		});
		const signedInRefresh = await cookieValue(context, 'lk_refresh');
		await expireAccessCookie(context, page);

		await page.goto('/home');

		await expect(page).toHaveURL(/\/home$/);
		const refreshCalls = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path === '/api/v1/auth/refresh'
		);
		expect(refreshCalls).toHaveLength(1);
		expect(JSON.parse(refreshCalls[0].body)).toEqual({ refresh_token: signedInRefresh });
		const cookies = await context.cookies();
		expect(cookies.find((c) => c.name === 'lk_access')?.value).toBe(REFRESHED_ACCESS);
		expect(cookies.find((c) => c.name === 'lk_refresh')?.value).toBe(REFRESHED_REFRESH);
	});

	test('proxy mutation rejected with 401 → refresh → body replayed', async ({ page, context }) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 200,
			body: {
				...fakeLoginResponse(),
				access_token: REFRESHED_ACCESS,
				refresh_token: REFRESHED_REFRESH
			}
		});
		await registerMock({
			method: 'POST',
			path: '/api/v1/roles',
			status: 201,
			body: { id: ROLE_ID }
		});
		// Go rejects the first attempt, accepts the replay.
		await registerMock({
			method: 'POST',
			path: '/api/v1/roles',
			status: 401,
			headers: EXPIRED_HEADERS,
			body: EXPIRED_BODY,
			times: 1
		});
		const signedInAccess = await cookieValue(context, 'lk_access');

		const result = await page.evaluate(async () => {
			const csrf = document.cookie.match(/(?:^|; )lk_csrf=([^;]+)/)?.[1] ?? '';
			const resp = await window.specFetch('/api/v1/roles', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
				body: JSON.stringify({ name: 'replayed' })
			});
			return { status: resp.status, body: await resp.json() };
		});

		expect(result).toEqual({ status: 201, body: { id: ROLE_ID } });
		const calls = await listMockCalls();
		const widgetCalls = calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/roles');
		expect(widgetCalls).toHaveLength(2);
		// Go rejects the still-present (stale) access token; the retry carries the new one.
		expect(widgetCalls[0].authorization).toBe(`Bearer ${signedInAccess}`);
		expect(widgetCalls[1].authorization).toBe(`Bearer ${REFRESHED_ACCESS}`);
		expect(widgetCalls[1].body).toBe(JSON.stringify({ name: 'replayed' }));
		expect(
			calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/auth/refresh')
		).toHaveLength(1);
	});

	test('logout revokes the refresh token on the Go API', async ({ page, context }) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({ method: 'POST', path: '/api/v1/auth/logout', status: 204 });

		const signedInRefresh = await cookieValue(context, 'lk_refresh');

		await page.getByRole('button', { name: 'User menu' }).click();
		await page.getByRole('menuitem', { name: /sign out/i }).click();
		await page.waitForURL(/\/signin/);

		const logoutCalls = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path === '/api/v1/auth/logout'
		);
		expect(logoutCalls).toHaveLength(1);
		expect(JSON.parse(logoutCalls[0].body)).toEqual({ refresh_token: signedInRefresh });
		await expectCookiesGone(context, ['lk_refresh', 'lk_access']);
	});

	test('a rejected refresh token ends the session', async ({ page, context }) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 401,
			body: refreshRejectedBody()
		});
		await expireAccessCookie(context, page);

		await page.goto('/home');

		await expect(page).toHaveURL(/\/signin\?next=%2Fhome$/);
		await expectCookiesGone(context, ['lk_refresh', 'lk_csrf']);
	});

	async function registerRefresh(): Promise<void> {
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 200,
			body: {
				...fakeLoginResponse(),
				access_token: REFRESHED_ACCESS,
				refresh_token: REFRESHED_REFRESH
			}
		});
	}

	const refreshCallsOf = async () =>
		(await listMockCalls()).filter((c) => c.method === 'POST' && c.path === '/api/v1/auth/refresh');

	test('a child load refreshes via the hook instead of bouncing to /signin', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-user' });
		await registerRefresh();
		await expireAccessCookie(context, page);

		await page.goto('/settings/account/profile');

		await expect(page).toHaveURL(/\/settings\/account\/profile$/);
		await expect(page.getByLabel(/designation/i)).toBeVisible();
		expect(await refreshCallsOf()).toHaveLength(1);
		expect(await cookieValue(context, 'lk_access')).toBe(REFRESHED_ACCESS);
	});

	test('a form action submitted with an expired access cookie succeeds', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-user' });
		await registerRefresh();
		await registerMock({
			method: 'PATCH',
			path: `/api/v1/users/${TEST_MEMBERSHIP_ID}/profile`,
			status: 200,
			body: fakeUserDto({ membership_id: TEST_MEMBERSHIP_ID })
		});
		await page.goto('/settings/account/profile');
		await page.getByLabel(/designation/i).fill('Regional Manager');
		await expireAccessCookie(context);

		await page.getByRole('button', { name: /save changes/i }).click();

		await expect(page.getByText('Profile saved.')).toBeVisible();
		await expect(page).toHaveURL(/\/settings\/account\/profile/);
		const patches = (await listMockCalls()).filter((c) => c.method === 'PATCH');
		expect(patches).toHaveLength(1);
		expect(patches[0].authorization).toBe(`Bearer ${REFRESHED_ACCESS}`);
		expect(JSON.parse(patches[0].body)).toMatchObject({ designation: 'Regional Manager' });
		expect(await refreshCallsOf()).toHaveLength(1);
	});

	test('the root page lands on the dashboard after the access cookie expires', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerRefresh();
		await expireAccessCookie(context, page);

		await page.goto('/');

		await expect(page).toHaveURL(/\/home$/);
	});

	test('goFetch retries once with a refreshed token when Go answers 401', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-user' });
		await registerRefresh();
		const profilePath = `/api/v1/users/${TEST_MEMBERSHIP_ID}/profile`;
		// Go answers the saved member as GET returns it
		await registerMock({
			method: 'PATCH',
			path: profilePath,
			status: 200,
			body: fakeUserDto({ membership_id: TEST_MEMBERSHIP_ID })
		});
		await registerMock({
			method: 'PATCH',
			path: profilePath,
			status: 401,
			headers: EXPIRED_HEADERS,
			body: EXPIRED_BODY,
			times: 1
		});
		await page.goto('/settings/account/profile');
		const staleAccess = await cookieValue(context, 'lk_access');

		await page.getByRole('button', { name: /save changes/i }).click();

		await expect(page.getByText('Profile saved.')).toBeVisible();
		const patches = (await listMockCalls()).filter((c) => c.method === 'PATCH');
		expect(patches.map((c) => c.authorization)).toEqual([
			`Bearer ${staleAccess}`,
			`Bearer ${REFRESHED_ACCESS}`
		]);
		expect(await refreshCallsOf()).toHaveLength(1);
	});
	test('only the access cookie dropped: an /api POST refreshes once and replays with the new Bearer', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerRefresh();
		await registerMock({
			method: 'POST',
			path: '/api/v1/roles',
			status: 201,
			body: { id: ROLE_ID }
		});
		await expireAccessCookie(context);

		const result = await page.evaluate(async () => {
			const csrf = document.cookie.match(/(?:^|; )lk_csrf=([^;]+)/)?.[1] ?? '';
			const resp = await window.specFetch('/api/v1/roles', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
				body: JSON.stringify({ name: 'after-expiry' })
			});
			return { status: resp.status, body: await resp.json() };
		});

		expect(result).toEqual({ status: 201, body: { id: ROLE_ID } });
		expect(await refreshCallsOf()).toHaveLength(1);
		const widgets = (await listMockCalls()).filter((c) => c.path === '/api/v1/roles');
		expect(widgets).toHaveLength(1);
		expect(widgets[0].authorization).toBe(`Bearer ${REFRESHED_ACCESS}`);
	});
	test('refresh rejected: the proxy relays Go 401 (not a 500) and the session ends', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 401,
			body: refreshRejectedBody('session_expired')
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 401,
			headers: EXPIRED_HEADERS,
			body: EXPIRED_BODY
		});
		// the context the tab showed, carried by the call as the page would; the tab leaves so the call is the only one
		const shown = await currentFingerprint(context);
		await expireAccessCookie(context, page);

		const resp = await page.request.get('/api/v1/users', {
			headers: { [SCOPE_CONTEXT_HEADER]: shown }
		});

		expect(resp.status()).toBe(401);
		expect(await resp.json()).toMatchObject({ error: 'session_expired' });
		await expectCookiesGone(context, ['lk_refresh', 'lk_csrf']);
	});

	test('refresh unavailable (Go down): 503 refresh_unavailable, session cookies kept', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 503,
			body: { error: 'unavailable' }
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 401,
			headers: EXPIRED_HEADERS,
			body: EXPIRED_BODY
		});
		const refreshBefore = await cookieValue(context, 'lk_refresh');
		await expireAccessCookie(context);

		const result = await page.evaluate(async () => {
			const resp = await window.specFetch('/api/v1/users');
			return { status: resp.status, body: (await resp.json()) as Record<string, unknown> };
		});

		expect(result.status).toBe(503);
		expect(result.body).toMatchObject({ error: 'refresh_unavailable' });
		expect(await cookieValue(context, 'lk_refresh')).toBe(refreshBefore);
	});

	test('refresh unavailable on a full navigation: 503 error page, cookies kept, reload recovers', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 503,
			body: { error: 'unavailable' }
		});
		const refreshBefore = await cookieValue(context, 'lk_refresh');
		await expireAccessCookie(context, page);

		// Go being down is not "signed out": no bounce to /signin.
		const app = await page.goto('/home');
		expect(app?.status()).toBe(503);
		await expect(page).toHaveURL(/\/home$/);
		const root = await page.goto('/');
		expect(root?.status()).toBe(503);
		await expect(page).toHaveURL(/\/$/);
		expect(await cookieValue(context, 'lk_refresh')).toBe(refreshBefore);

		// Go is healthy again: the same tab recovers on reload.
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 200,
			body: {
				...fakeLoginResponse(),
				access_token: REFRESHED_ACCESS,
				refresh_token: REFRESHED_REFRESH
			}
		});
		await page.goto('/home');
		await expect(page).toHaveURL(/\/home$/);
		await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
	});

	test('refresh unavailable on a real client query: the SPA stays on the page, not /signin', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.users.view', 'identity.users.manage']
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/roles',
			status: 200,
			body: { has_more: false, roles: [] }
		});
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 503,
			body: { error: 'unavailable' }
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 401,
			headers: EXPIRED_HEADERS,
			body: EXPIRED_BODY
		});

		await page.goto('/settings/users');
		// First attempt + 2 retries (ServerError), each one a refresh attempt.
		await expect
			.poll(
				async () => (await listMockCalls()).filter((c) => c.path === '/api/v1/auth/refresh').length,
				{ timeout: 15_000 }
			)
			.toBeGreaterThanOrEqual(3);
		// The query has settled as an error (the guard has had its say): the user was never sent away.
		await expect(page.getByRole('alert').filter({ hasText: "Couldn't load" })).toBeVisible();
		await expect(page).toHaveURL(/\/settings\/users$/);
	});

	test('refresh rejected on a real client query: the SPA lands on /signin', async ({ page }) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.users.view', 'identity.users.manage']
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/roles',
			status: 200,
			body: { has_more: false, roles: [] }
		});
		await registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 401,
			body: refreshRejectedBody()
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 401,
			headers: EXPIRED_HEADERS,
			body: EXPIRED_BODY
		});

		// The (app) layout load succeeds (access cookie present); the client
		// query then hits the proxy, which cannot refresh.
		await page.goto('/settings/users');

		await expect(page).toHaveURL(/\/signin\?next=%2Fsettings%2Fusers$/);
	});
});

/**
 * A rejected refresh tells the sign-in page why, once.
 *
 * Go: internal/identity/ports/http.go handleRefresh (lines 580-611 at 44ff2b16) answers
 * 401 `refresh_rejected` and names `reason` for exactly three arms (errcodes.go RefreshReason*:
 * `session_expired`, `tenant_suspended`, `tenant_not_active`); every other refusal has no `reason`
 * (docs/BFF_API_CHANGES.md rows 28, 37, 38, 39).
 */
test.describe('a rejected refresh tells the sign-in page why', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	// each notice is a screen of the sign-in family (its h1), not a line above the form
	const SESSION_ENDED = 'You were signed out';
	const SUSPENDED = 'Your company is suspended';
	const NOT_ACTIVE = 'Your company is not active';

	const rejectRefresh = (reason?: string) =>
		registerMock({
			method: 'POST',
			path: '/api/v1/auth/refresh',
			status: 401,
			body: refreshRejectedBody(reason)
		});
	const hydrated = (page: Page) =>
		expect(page.locator('html[data-hydrated="true"]')).toBeAttached();

	for (const [label, reason, sentence] of [
		['session_expired (idle or absolute end)', 'session_expired', SESSION_ENDED],
		['tenant_suspended', 'tenant_suspended', SUSPENDED],
		['tenant_not_active', 'tenant_not_active', NOT_ACTIVE],
		['no reason (unknown, revoked, reused)', undefined, SESSION_ENDED],
		['a reason Go does not have', 'made_up_reason', SESSION_ENDED]
	] as const) {
		test(`${label}: /signin says it once, a reload does not`, async ({ page, context }) => {
			await signInAsTier(page, { tier: 'tenant-admin' });
			await rejectRefresh(reason);
			await expireAccessCookie(context, page);

			await page.goto('/home');

			await expect(page).toHaveURL(/\/signin\?next=%2Fhome$/);
			await expect(page.getByRole('heading', { level: 1, name: sentence })).toBeVisible();
			// the session is over in the browser, and the notice was taken
			await expectCookiesGone(context, ['lk_refresh', 'lk_access', 'lk_csrf', 'lk_signin_notice']);

			await page.reload();
			await hydrated(page);
			await expect(page.getByRole('heading', { level: 1, name: sentence })).toHaveCount(0);
			await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
		});
	}

	// re-review 2 RR2-M7 (ADR 0078): a must-change session never outlives its temporary password's 24 hours. Go refuses
	// the refresh with this reason; the BFF ends the session like any refused refresh and the existing notice cookie
	// (no new carrier) tells the sign-in page, as a line above the ordinary form, in the server's own HTML (no JS)
	test('temporary_password_expired: a line above the form, said once, in the server-rendered page', async ({
		page,
		context
	}) => {
		const SENTENCE =
			'This temporary password has expired. Ask whoever gave you the temporary password for a new one.';
		await signInAsTier(page, { tier: 'tenant-admin' });
		await rejectRefresh('temporary_password_expired');
		await expireAccessCookie(context, page);

		// the answer that ends the session carries the notice; the session cookies are cleared
		const ended = await page.request.get('/home', { maxRedirects: 0 });
		expect(ended.headers().location).toBe('/signin?next=%2Fhome');
		const header = ended
			.headersArray()
			.filter((h) => h.name.toLowerCase() === 'set-cookie')
			.map((h) => h.value)
			.find((v) => v.startsWith('lk_signin_notice='));
		expect(header).toMatch(/^lk_signin_notice=temporary_password_expired;/);
		await expectCookiesGone(context, ['lk_refresh', 'lk_access', 'lk_csrf']);

		// the HTML itself says it (what a browser without JS gets), once
		const first = await (await page.request.get('/signin')).text();
		expect(first).toContain(SENTENCE);
		expect(first).not.toContain('You were signed out');
		expect(await (await page.request.get('/signin')).text()).not.toContain(SENTENCE);
	});

	test('temporary_password_expired: the sign-in page shows the line above the ordinary form', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await rejectRefresh('temporary_password_expired');
		await expireAccessCookie(context, page);
		await page.goto('/home');
		await expect(page).toHaveURL(/\/signin\?next=%2Fhome$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
		await expect(
			page.getByRole('status').filter({ hasText: 'This temporary password has expired' })
		).toBeVisible();
		await page.reload();
		await hydrated(page);
		await expect(page.getByText('This temporary password has expired')).toHaveCount(0);
	});

	test('the notice cookie: the name only, on /signin, two minutes, SameSite=Lax, httpOnly (the server is the only reader)', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await rejectRefresh('tenant_suspended');
		await expireAccessCookie(context, page);

		// Without following the redirect: the answer that ends the session carries the cookie.
		const resp = await page.request.get('/home', { maxRedirects: 0 });
		expect(resp.headers().location).toBe('/signin?next=%2Fhome');
		// SameSite is read from the Set-Cookie header the server sent, the contract: Playwright's WebKit (Windows,
		// over http) reports a Lax cookie as None in its jar, so the jar cannot tell the attribute.
		const header = resp
			.headersArray()
			.filter((h) => h.name.toLowerCase() === 'set-cookie')
			.map((h) => h.value)
			.find((v) => v.startsWith('lk_signin_notice='));
		expect(header).toMatch(/;\s*SameSite=Lax(;|$)/i);
		expect(header).toMatch(/;\s*Path=\/signin(;|$)/i);
		expect(header).toMatch(/;\s*HttpOnly(;|$)/i);
		const notice = (await context.cookies(`${appOrigin()}/signin`)).find(
			(c) => c.name === 'lk_signin_notice'
		);
		expect(notice).toMatchObject({ value: 'tenant_suspended', path: '/signin', httpOnly: true });
		expect(notice!.expires - Date.now() / 1000).toBeGreaterThan(100);
		expect(notice!.expires - Date.now() / 1000).toBeLessThanOrEqual(120);
		// not sent anywhere but the sign-in page
		expect((await context.cookies(`${appOrigin()}/home`)).map((c) => c.name)).not.toContain(
			'lk_signin_notice'
		);
	});

	test('rejected on a client query (the proxy): the SPA lands on /signin with the sentence', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.users.view', 'identity.users.manage']
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/roles',
			status: 200,
			body: { has_more: false, roles: [] }
		});
		await rejectRefresh('tenant_not_active');
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 401,
			headers: EXPIRED_HEADERS,
			body: EXPIRED_BODY
		});

		await page.goto('/settings/users');

		await expect(page).toHaveURL(/\/signin\?next=%2Fsettings%2Fusers$/);
		// the notice is a screen of the sign-in family: its h1
		await expect(page.getByRole('heading', { level: 1, name: NOT_ACTIVE })).toBeVisible();
	});

	test('signing out sets no notice', async ({ page, context }) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMock({ method: 'POST', path: '/api/v1/auth/logout', status: 204 });

		await page.getByRole('button', { name: 'User menu' }).click();
		await page.getByRole('menuitem', { name: /sign out/i }).click();
		await page.waitForURL(/\/signin/);
		await hydrated(page);

		await expectCookiesGone(context, ['lk_signin_notice']);
		for (const sentence of [SESSION_ENDED, SUSPENDED, NOT_ACTIVE])
			await expect(page.getByText(sentence)).toHaveCount(0);
	});
});
