import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { fakeLead, fakePage } from '../support/fake/playwright.ts';

/**
 * Finding a lead by phone (W3 lists 4, Task 2): the box sends `phone` (what was typed) and not `name` when it holds a
 * number, the number never reaches the URL or `sessionStorage`, and Back brings the box and its results back.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000008${String(n).padStart(2, '0')}`;
const lead = (n: number) =>
	fakeLead({
		id: U(n),
		tenant_id: TEST_TENANT_ID,
		stage: 'contacted',
		contact_name: `Sharma ${n}`,
		assignee_membership_id: TEST_MEMBERSHIP_ID
	});
const NUMBER = '98765 43210';

const readsOf = async () =>
	(await listMockCalls())
		.filter((c) => c.method === 'GET' && c.path === '/api/v1/crm/leads')
		.map((c) => new URLSearchParams(c.query));
const stored = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(sessionStorage)));

test('a typed number asks Go by phone, stays out of the URL and sessionStorage, and survives Back', async ({
	page
}) => {
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/crm/leads',
			status: 200,
			body: fakePage((i) => lead(i + 1), 2, { sort: 'created:desc' })
		},
		{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
		{
			method: 'GET',
			path: `/api/v1/crm/leads/${U(1)}/calls`,
			status: 200,
			body: fakePage(() => lead(1), 0, { sort: 'created:desc' })
		},
		{
			method: 'GET',
			path: '/api/v1/users/names',
			status: 200,
			body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
		}
	]);
	await signInAsTier(page, { tier: 'tenant-user', permissions: ['crm.leads.read'] });
	await page.goto('/leads/all');
	await page.waitForSelector('html[data-hydrated="true"]');

	const box = page.getByRole('searchbox', { name: 'Search leads by name or phone' });
	await box.fill('987');
	await expect(page.getByText('Type at least 4 digits')).toBeVisible();
	await box.fill(NUMBER);
	await box.press('Enter');
	await expect.poll(async () => (await readsOf()).at(-1)?.get('phone')).toBe(NUMBER);
	expect((await readsOf()).at(-1)!.has('name')).toBe(false);
	expect(page.url()).not.toContain('98765');
	expect(await stored(page)).not.toContain('98765');

	await page.getByRole('link', { name: /^Sharma 1\b/ }).click();
	await expect(page).toHaveURL(new RegExp(`/leads/all/${U(1)}`));
	await page.goBack();
	await expect(box).toHaveValue(NUMBER);
	await expect(page.getByRole('link', { name: /^Sharma 1\b/ })).toBeVisible();
	expect(page.url()).not.toContain('98765');
	expect(await stored(page)).not.toContain('98765');

	// a name is still a name
	await box.fill('Sharma');
	await box.press('Enter');
	await expect.poll(async () => (await readsOf()).at(-1)?.get('name')).toBe('Sharma');
	expect((await readsOf()).at(-1)!.has('phone')).toBe(false);
});
