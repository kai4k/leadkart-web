import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMock, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { ACME } from './helpers/enter-scope';
import { TEST_TENANT_ID } from './helpers/fake-jwt';
import { mintScopeCookie } from './helpers/scope-cookie';
import { appOrigin } from './helpers/worker-ports';

/**
 * The service worker stores public build output and static images only. Signed-in HTML pages and
 * `__data.json` carry capabilities, tenant data and the CSRF value; `/api` JSON is the tenant's data
 * (the Cache API is keyed by URL alone, no user and no tenant, and survives sign-out): none of it is
 * ever written, and `/api` is not intercepted at all.
 */

/** Every request path held in any cache. */
async function allCachedPaths(page: Page): Promise<string[]> {
	return page.evaluate(async () => {
		const out: string[] = [];
		for (const name of await caches.keys()) {
			for (const req of await (await caches.open(name)).keys()) out.push(new URL(req.url).pathname);
		}
		return out;
	});
}

/** A cached path that is a page or its data, not build output or a static file. */
const isPageOrData = (path: string) =>
	path.endsWith('__data.json') || (!path.startsWith('/_app/') && !/\.[a-z0-9]+$/i.test(path));

/** Sign in, let the worker take control, then browse a list page that makes API calls. */
async function browse(page: Page): Promise<void> {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: ['crm.leads.view'] });
	await registerMock({
		method: 'GET',
		path: '/api/v1/crm/leads',
		status: 200,
		body: { items: [], has_more: false, sort: 'created:desc' }
	});
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	await page.reload();
	// The list's first page comes in the document (the page's load reads it on the server through the BFF,
	// src/lib/api/first-screen.ts): the worker sees that HTML; the /api spec below calls the list itself.
	await page.goto('/leads');
	// the page the app actually serves for it (the open view), the one the worker must not store
	await expect(page).toHaveURL(/\/leads\/all$/);
	await expect(page.locator('#main-content')).toBeVisible();
	await expect
		.poll(async () => (await listMockCalls()).some((c) => c.path === '/api/v1/crm/leads'))
		.toBe(true);
}

test.describe('what the service worker stores', () => {
	// the worker is what this spec is about: allowed here, blocked for every other test (playwright.config.ts)
	test.use({ serviceWorkers: 'allow' });

	test.beforeEach(async () => {
		await resetMock();
	});

	test('a signed-in page is never written to any cache (HTML or __data.json)', async ({ page }) => {
		await browse(page);
		await page.goto('/home');
		await expect(page.locator('#main-content')).toBeVisible();
		// only build output and static files: no page path at all, whatever the app served
		const everything = await allCachedPaths(page);
		expect(everything.filter(isPageOrData)).toEqual([]);
	});

	test('no /api response is ever written to any cache', async ({ page }) => {
		await browse(page);
		// The worker controls the page: it must have had the chance to (wrongly) store the list.
		expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
		await page.evaluate(() => window.specFetch('/api/v1/crm/leads').then((r) => r.text()));
		expect((await allCachedPaths(page)).filter((p) => p.startsWith('/api'))).toEqual([]);
	});
});

/**
 * Every page whose first screen the server reads carries that tenant's data inlined in its HTML: none may be stored by
 * anything between the BFF and the person (a proxy, the browser's cache, the worker). The answer says so itself.
 */
const TENANT_PAGES = [
	'/home',
	'/leads/all',
	'/approvals/queue/permissions',
	'/approvals/mine/discounts',
	'/approvals/queue/email-changes',
	'/settings/users',
	'/settings/users/hierarchy',
	'/settings/roles',
	'/settings/tenant/activity',
	'/settings/tenant/bank-accounts',
	'/settings/tenant/gst-rates',
	'/settings/tenant/drug-schedules',
	'/settings/tenant/rules',
	'/settings/tenant/documents',
	'/settings/account/activity',
	'/settings/account/sessions'
];
const OPERATOR_PAGES = ['/operator/tenants', '/operator/audit', '/operator/email-change-requests'];
const SCOPE_PAGES = [
	'/operator/scope/members',
	'/operator/scope/roles',
	'/operator/scope/activity',
	'/operator/scope/settings'
];

test.describe('a server-rendered first screen is never stored', () => {
	// the header is the subject, not what the pages draw: their first-screen reads are named and left unanswered
	test.beforeEach(async () => {
		await resetMock();
	});

	test.describe('in a company', () => {
		test.use({
			unanswered: [
				...[
					'/api/v1/auth/me/activity',
					'/api/v1/company/bank-accounts',
					'/api/v1/company/commerce-settings',
					'/api/v1/company/document-settings',
					'/api/v1/company/drug-schedule-classes',
					'/api/v1/company/gst-rates',
					'/api/v1/crm/leads',
					'/api/v1/orders/approvals',
					'/api/v1/permission-requests',
					'/api/v1/roles',
					'/api/v1/users',
					`/api/v1/tenants/${TEST_TENANT_ID}/audit/events`
				].map((path) => `GET ${path}`)
			]
		});

		test("every company page answers 'private, no-store'", async ({ page }) => {
			await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
			for (const path of TENANT_PAGES) {
				const response = await page.request.get(path, { maxRedirects: 0 });
				expect(response.status(), path).toBe(200);
				expect(response.headers()['cache-control'], path).toBe('private, no-store');
			}
		});
	});

	test.describe('in the operator area', () => {
		test.use({
			unanswered: [
				...[
					'/api/v1/company/commerce-settings',
					'/api/v1/roles',
					'/api/v1/users',
					'/api/v1/platform/audit/access',
					'/api/v1/platform/email-change-requests',
					'/api/v1/platform/tenants',
					`/api/v1/tenants/${ACME.id}/audit/events`
				].map((path) => `GET ${path}`)
			]
		});

		test("every operator page answers 'private, no-store'", async ({ page }) => {
			await signInAsTier(page, {
				tier: 'platform-super',
				permissions: ['platform.tenants.view', 'platform.tenants.manage', 'platform.audit.view'],
				is_super_user: true
			});
			for (const path of OPERATOR_PAGES) {
				const response = await page.request.get(path, { maxRedirects: 0 });
				expect(response.status(), path).toBe(200);
				expect(response.headers()['cache-control'], path).toBe('private, no-store');
			}
			// and inside a company (the scope cookie planted with the page away, as another tab would)
			await page.goto('about:blank');
			await page.context().addCookies([
				{
					name: 'lk_op_tenant',
					value: mintScopeCookie(
						{ id: ACME.id, slug: ACME.slug, display_name: ACME.display_name },
						600
					),
					url: appOrigin()
				}
			]);
			await registerMock({
				method: 'GET',
				path: `/api/v1/tenants/${ACME.id}`,
				status: 200,
				body: ACME
			});
			for (const path of SCOPE_PAGES) {
				const response = await page.request.get(path, { maxRedirects: 0 });
				expect(response.status(), path).toBe(200);
				expect(response.headers()['cache-control'], path).toBe('private, no-store');
			}
		});
	});
});
