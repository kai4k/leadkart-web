import { expect, test, type BrowserContext, type Page } from './helpers/test';
import { expectCookiesGone, expireAccessCookie } from './helpers/cookies';
import { listMockCalls, registerMock, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';

/**
 * One device at a time (Go ADR 0068 D15, owner decision 2026-11-29): a sign-in on another device ends this one.
 * Go then answers this device's access token 401 `session_replaced` (with the Bearer challenge, like every expiry
 * 401) and its refresh token 401 `refresh_rejected` with `reason: session_replaced`. Whichever path meets it first
 * (a server load through goFetch, a client query through the proxy, the hook with the access cookie gone), the BFF
 * ends the session and the sign-in page says why, once: "You were signed out because you signed in on another
 * device."
 */

const REPLACED = 'You were signed out because you signed in on another device.';

/** Go's authn answer to a token of a session a later sign-in ended (internal/common/authn/security_stamp.go). */
const replacedAnswer = (method: 'GET' | 'POST', path: string, times?: number) =>
	registerMock({
		method,
		path,
		status: 401,
		headers: { 'www-authenticate': 'Bearer realm="leadkart"' },
		body: { error: 'session_replaced', message: 'signed in on another device' },
		...(times === undefined ? {} : { times })
	});

/** Go's refusal of that session's refresh token (internal/identity/ports/http.go handleRefresh). */
const refreshReplaced = () =>
	registerMock({
		method: 'POST',
		path: '/api/v1/auth/refresh',
		status: 401,
		body: {
			type: 'https://leadkart.api/errors/refresh_rejected',
			title: 'Unauthorized',
			status: 401,
			error: 'refresh_rejected',
			reason: 'session_replaced'
		}
	});

const hydrated = (page: Page) => expect(page.locator('html[data-hydrated="true"]')).toBeAttached();

async function expectSignedOutWithTheReason(page: Page, context: BrowserContext, next: string) {
	await expect(page).toHaveURL(new RegExp(`/signin\\?next=${encodeURIComponent(next)}$`));
	await hydrated(page);
	// a line above the ordinary sign-in form, announced as a status
	await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
	await expect(page.getByText(REPLACED)).toBeVisible();
	await expect(page.getByRole('status').filter({ hasText: REPLACED })).toHaveCount(1);
	await expectCookiesGone(context, ['lk_refresh', 'lk_access', 'lk_csrf', 'lk_signin_notice']);
	// said once: a reload is the plain sign-in page
	await page.reload();
	await hydrated(page);
	await expect(page.getByText(REPLACED)).toHaveCount(0);
}

test.describe('signed in on another device', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('a server load (goFetch) meets session_replaced: the session ends and /signin says why', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await refreshReplaced();
		await replacedAnswer('GET', '/api/v1/auth/me/capabilities', 1);

		await page.goto('/home');

		await expectSignedOutWithTheReason(page, context, '/home');
		// the BFF asked Go once, then never again with the ended session's refresh token
		const refreshes = (await listMockCalls()).filter((c) => c.path === '/api/v1/auth/refresh');
		expect(refreshes).toHaveLength(1);
	});

	test('a client query (the proxy) meets session_replaced: the SPA lands on /signin with the sentence', async ({
		page,
		context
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
		await refreshReplaced();
		await replacedAnswer('GET', '/api/v1/users');

		await page.goto('/settings/users');

		await expectSignedOutWithTheReason(page, context, '/settings/users');
	});

	test('the access cookie already gone (the hook refreshes): the refusal names the other device', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await refreshReplaced();
		await expireAccessCookie(context, page);

		await page.goto('/home');

		await expectSignedOutWithTheReason(page, context, '/home');
	});
});
