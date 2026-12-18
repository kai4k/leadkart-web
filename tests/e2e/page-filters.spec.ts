import { expect, test, type Page } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { fakeLead, fakeMemberHit, fakePage } from '../support/fake/playwright.ts';

/**
 * Page-state filters (W3 lists plan 2 Task 3, CLAUDE.md rule 10): an owner picked in a list's filter bar is page
 * state. It survives opening a record and Back (the page's snapshot), yet no membership id is ever in the address bar
 * or in what the snapshot writes to `sessionStorage` (only an opaque key).
 */
const U = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const ASHA = U(61);

const lead = (n: number) =>
	fakeLead({
		id: U(n),
		tenant_id: TEST_TENANT_ID,
		contact_name: `Mahesh Agarwal ${n}`,
		assignee_membership_id: TEST_MEMBERSHIP_ID
	});

async function open(page: Page, path: string) {
	await signInAsTier(page, {
		tier: 'tenant-user',
		permissions: ['crm.leads.read', 'crm.leads.manage', 'crm.leads.assign']
	});
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

const stored = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(sessionStorage)));

test('an owner filter survives opening a record and Back, never in the URL or sessionStorage', async ({
	page
}) => {
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/crm/leads',
			status: 200,
			body: fakePage((i) => lead(i + 1), 3, { sort: 'created:desc' })
		},
		{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
		{
			method: 'GET',
			path: `/api/v1/crm/leads/${U(1)}/calls`,
			status: 200,
			body: { items: [], has_more: false }
		},
		{
			method: 'GET',
			path: '/api/v1/users/search',
			status: 200,
			body: { members: [fakeMemberHit({ membership_id: ASHA, display_name: 'Asha Rao' })] }
		},
		{
			method: 'GET',
			path: '/api/v1/users/names',
			status: 200,
			body: {
				names: [
					{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' },
					{ id: ASHA, display_name: 'Asha Rao', status: 'active' }
				]
			}
		}
	]);
	await open(page, '/leads/all');
	await page.getByRole('button', { name: 'Filters' }).click();
	await page.getByRole('combobox', { name: 'Owner' }).click();
	await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Asha', { delay: 30 });
	await page.getByRole('option', { name: /Asha Rao/ }).click();
	const chip = page.getByRole('button', { name: 'Remove Owner filter: Asha Rao' });
	await expect(chip).toBeVisible();
	expect(page.url()).not.toContain(ASHA);

	await page
		.getByRole('link', { name: /Mahesh Agarwal 1\b/ })
		.first()
		.click();
	await expect(page).toHaveURL(new RegExp(`/leads/all/${U(1)}`));
	expect(page.url()).not.toContain(ASHA);

	await page.goBack();
	await expect(page).toHaveURL(/\/leads\/all(\?|$)/);
	await expect(chip).toBeVisible();
	expect(page.url()).not.toContain(ASHA);

	// another app unmounts the list: only the snapshot brings the owner back (A-M6)
	await page.locator('[data-shell="dock"]').getByRole('link', { name: /^Home/ }).click();
	await expect(page).not.toHaveURL(/\/leads/);
	await expect(chip).toHaveCount(0);
	await page.goBack();
	await expect(page).toHaveURL(/\/leads\/all(\?|$)/);
	await expect(chip).toBeVisible();
	expect(page.url()).not.toContain(ASHA);
	expect(await stored(page)).not.toContain(ASHA);
	expect(await stored(page)).not.toContain('Asha');
});
