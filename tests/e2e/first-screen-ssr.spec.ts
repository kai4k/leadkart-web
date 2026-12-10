import { expect, test } from './helpers/test';
import { HOME_GREETING, signInAsTier, type SignInOpts } from './helpers/sign-in';
import { listMockCalls, registerMock, registerMocks } from './helpers/mock';
import { TEST_TENANT_ID } from './helpers/fake-jwt';
import { fakeLead, fakePage } from '../support/fake/playwright.ts';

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

		const before = await calls(SUMMARY);
		await page.goto('/home');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expect(page.locator('[data-widget="today"]')).toBeVisible();
		// the server's read only: the hydration replayed it
		expect(await calls(SUMMARY)).toBe(before + 1);
	});

	test("the open Leads view's first page is in the document", async ({ page }) => {
		await signInAsTier(page, OWNER);
		const lead = fakeLead({ tenant_id: TEST_TENANT_ID, contact_name: 'Mahalaxmi Medical Hall' });
		await registerMock({
			method: 'GET',
			path: LEADS,
			status: 200,
			body: fakePage(() => lead, 1)
		});

		const html = await (await page.request.get('/leads/all')).text();
		expect(html).toContain('>Mahalaxmi Medical Hall<');

		const before = await calls(LEADS);
		await page.goto('/leads/all');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expect(page.getByTestId('leads-list').getByText('Mahalaxmi Medical Hall')).toBeVisible();
		expect(await calls(LEADS)).toBe(before + 1);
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
