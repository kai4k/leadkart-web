import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { listMockCalls, registerMocks } from './helpers/mock';
import { TEST_TENANT_ID, TEST_TENANT_SLUG } from './helpers/fake-jwt';
import { SCREEN_SAMPLES } from './helpers/screens';
import { fake } from '../support/fake/playwright.ts';
import { DistributionRulesDto } from '#lib/api/generated/contract/crm.ts';

/** Distribution rules (2.11): the page only; Go's contract is proven in `tests/live`. */

const RULES = fake(
	DistributionRulesDto,
	{
		rules: [],
		cap_open_leads: null,
		fallback_membership_id: null,
		first_call_hours: null,
		updated_at: null,
		updated_by_membership_id: null,
		version: 0
	},
	{ seed: 1 }
);

async function admin(page: Page, permissions: string[]) {
	await signInAsTier(page, {
		tier: 'tenant-user',
		permissions,
		tenant_id: TEST_TENANT_ID,
		tenant_slug: TEST_TENANT_SLUG
	});
	await registerMocks([
		{ method: 'GET', path: '/api/v1/crm/distribution-rules', status: 200, body: RULES },
		{ method: 'PUT', path: '/api/v1/crm/distribution-rules', status: 204 }
	]);
}

test('a territory rule without an area is refused before it is sent', async ({ page }) => {
	await admin(page, ['crm.leads.assign', 'crm.distribution_rules.manage']);
	await page.goto('/leads/rules');
	await page.getByRole('button', { name: 'Add territory rule' }).click();
	await page.getByRole('textbox', { name: 'Reason for the change' }).fill('First rules');
	await page.getByRole('button', { name: 'Save rules' }).click();
	await expect(page.getByText('Add at least one pincode, district or state.')).toBeVisible();
	expect((await listMockCalls()).filter((c) => c.method === 'PUT')).toHaveLength(0);
});

test('without the manage permission the rules are read only', async ({ page }) => {
	await admin(page, ['crm.leads.assign']);
	await page.goto('/leads/rules');
	await expect(page.getByRole('heading', { name: 'Distribution rules' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Save rules' })).toHaveCount(0);
});

test.describe('Distribution rules: the screen fits', () => {
	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await admin(page, ['crm.leads.assign', 'crm.distribution_rules.manage']);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await page.goto('/leads/rules');
			await page.getByRole('button', { name: 'Add territory rule' }).click();
			await screen.expectScreen(page, page.getByRole('heading', { name: 'Distribution rules' }));
		});
	}
});
