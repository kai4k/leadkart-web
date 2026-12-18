import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { expectScreenFits, FIT_SCREENS } from './helpers/screens';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { fakeBulkChange, fakeLead, fakePage } from '../support/fake/playwright.ts';

/**
 * Bulk changes on the Leads list (W3 lists 4, Task 6): tick leads, change their stage, temperature or follow-up in
 * one call; the toast names changed and skipped, the skipped stay ticked, and Go is asked once with a command id.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000008${String(n).padStart(2, '0')}`;
const lead = (n: number) =>
	fakeLead({
		id: U(n),
		tenant_id: TEST_TENANT_ID,
		stage: 'contacted',
		contact_name: `Lead number ${n}`,
		assignee_membership_id: TEST_MEMBERSHIP_ID
	});
const MANAGE = ['crm.leads.read', 'crm.leads.manage', 'crm.leads.assign'];

async function open(page: Page, permissions = MANAGE) {
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/crm/leads',
			status: 200,
			body: fakePage((i) => lead(i + 1), 4)
		},
		{
			method: 'GET',
			path: '/api/v1/users/names',
			status: 200,
			body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
		}
	]);
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto('/leads/all');
	await page.waitForSelector('html[data-hydrated="true"]');
}
const tick = (page: Page, n: number) =>
	page.getByRole('checkbox', { name: new RegExp(`Lead number ${n}`) }).click();
const posts = async (path: string) =>
	(await listMockCalls()).filter((c) => c.method === 'POST' && c.path === path);

test.describe('Leads: bulk changes', () => {
	test('no bar without a tick, and no change action without crm.leads.manage', async ({ page }) => {
		await open(page, ['crm.leads.read']);
		await expect(page.getByTestId('leads-list')).toBeVisible();
		await expect(page.getByRole('checkbox')).toHaveCount(0);
	});

	test('change stage: one call with a command id; the toast names changed and skipped; the skipped stay ticked', async ({
		page
	}) => {
		await open(page);
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/crm/leads/stage-changes',
				status: 200,
				body: fakeBulkChange({ changed: 2, skipped: [{ lead_id: U(2), code: 'unchanged' }] })
			}
		]);
		await tick(page, 1);
		await tick(page, 2);
		await tick(page, 3);
		await page.getByRole('button', { name: 'Change stage' }).click();
		const dialog = page.getByRole('dialog', { name: 'Change stage' });
		await dialog.getByLabel('Stage').selectOption('interested');
		await dialog.getByRole('button', { name: 'Change stage' }).click();
		await expect(page.getByText('2 changed, 1 skipped (1 already set)')).toBeVisible();
		const [call] = await posts('/api/v1/crm/leads/stage-changes');
		expect(JSON.parse(call!.body)).toEqual({
			lead_ids: [U(1), U(2), U(3)],
			stage: 'interested'
		});
		expect(call!['x-command-id']).toMatch(/^[0-9a-f-]{36}$/);
		await expect(page.getByRole('checkbox', { name: /Lead number 2/ })).toBeChecked();
		await expect(page.getByRole('checkbox', { name: /Lead number 1/ })).not.toBeChecked();
	});

	test('a lost stage asks why before it sends', async ({ page }) => {
		await open(page);
		await tick(page, 1);
		await page.getByRole('button', { name: 'Change stage' }).click();
		const dialog = page.getByRole('dialog', { name: 'Change stage' });
		await dialog.getByLabel('Stage').selectOption('lost');
		await dialog.getByRole('button', { name: 'Change stage' }).click();
		await expect(dialog.getByText('This field is required')).toBeVisible();
		expect(await posts('/api/v1/crm/leads/stage-changes')).toHaveLength(0);
	});

	test('add follow-up sends the due time with the command id Go requires', async ({ page }) => {
		await open(page);
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/crm/leads/reminder-additions',
				status: 200,
				body: fakeBulkChange({ changed: 2, skipped: [] })
			}
		]);
		await tick(page, 1);
		await tick(page, 2);
		await page.getByRole('button', { name: 'Add follow-up' }).click();
		const dialog = page.getByRole('dialog', { name: 'Add follow-up' });
		await dialog.getByRole('spinbutton', { name: /^day/ }).first().click();
		await page.keyboard.type('15012031'); // day, month, year: the segments advance on their own; 10:00 on the company's clock is 04:30 UTC
		await dialog.getByRole('button', { name: 'Add follow-up' }).click();
		await expect(page.getByText('2 changed')).toBeVisible();
		const [call] = await posts('/api/v1/crm/leads/reminder-additions');
		expect(call!['x-command-id']).toBeTruthy();
		const body = JSON.parse(call!.body);
		expect(body.lead_ids).toEqual([U(1), U(2)]);
		expect(body.due_at).toBe('2031-01-15T04:30:00.000Z');
	});

	test('with leads ticked the bar sits in the list and the screen does not scroll', async ({
		page
	}) => {
		const screen = FIT_SCREENS[0]!;
		await page.setViewportSize({ width: screen.width, height: screen.height });
		await open(page);
		await tick(page, 1);
		await expect(page.getByRole('button', { name: 'Change stage' })).toBeVisible();
		await expectScreenFits(page, page.getByTestId('leads-list'));
	});
});
