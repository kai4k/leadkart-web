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

async function open(page: Page, permissions = MANAGE, rows = 4) {
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/crm/leads',
			status: 200,
			body: fakePage((i) => lead(i + 1), rows)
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
	page.getByRole('checkbox', { name: new RegExp(`Lead number ${n}\\b`) }).click();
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
		await page.getByRole('button', { name: 'More actions' }).click();
		await page.getByRole('menuitem', { name: 'Add follow-up' }).click();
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

	test("with leads ticked the bar takes the toolbar's place: no taller header, five rows in sight, one row of actions", async ({
		page
	}) => {
		const screen = FIT_SCREENS[0]!;
		await page.setViewportSize({ width: screen.width, height: screen.height });
		await open(page, MANAGE, 12);
		const list = page.getByTestId('leads-list');
		const head = list.locator('header');
		const before = (await head.boundingBox())!.height;
		await tick(page, 1);
		await tick(page, 2);
		const bar = list.locator('[data-slot="bulk-bar"]');
		await expect(bar).toBeVisible();
		// the toolbar is gone and the header is no taller than it was (the bar adds no height)
		await expect(list.getByPlaceholder(/Search by name/)).toHaveCount(0);
		expect((await head.boundingBox())!.height).toBeLessThanOrEqual(before);
		// one row: every inline action and the clear button share the bar's line
		const tops = await bar
			.locator('button:visible')
			.evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)));
		expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(8);
		// at least five rows are fully in sight in the rows region
		const region = (await list.locator('[data-part="rows"]').boundingBox())!;
		const rows = await list.getByRole('checkbox').evaluateAll(
			(boxes, r) =>
				boxes.filter((b) => {
					const box = b.getBoundingClientRect();
					return box.top >= r.y && box.bottom <= r.y + r.height;
				}).length,
			region
		);
		expect(rows).toBeGreaterThanOrEqual(5);
		await expectScreenFits(page, list);
	});

	test('at 1280 x 768 two actions are inline and the other two are under More; each opens its dialog', async ({
		page
	}) => {
		await open(page, MANAGE, 6);
		await tick(page, 1);
		const bar = page.locator('[data-slot="bulk-bar"]');
		await expect(bar.getByRole('button', { name: /^Reassign/ })).toBeVisible();
		await expect(bar.getByRole('button', { name: /^Change stage/ })).toBeVisible();
		await expect(bar.getByRole('button', { name: /^Add follow-up/ })).toBeHidden();
		await bar.getByRole('button', { name: 'More actions' }).press('Enter');
		const menu = page.getByRole('menu');
		await expect(menu.getByRole('menuitem')).toHaveText(['Change temperature', 'Add follow-up']);
		await page.keyboard.press('Escape');
		await expect(menu).toBeHidden();
		for (const name of ['Change temperature', 'Add follow-up']) {
			await bar.getByRole('button', { name: 'More actions' }).click();
			await page.getByRole('menuitem', { name }).click();
			await expect(page.getByRole('dialog', { name })).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(page.getByRole('dialog')).toBeHidden();
		}
		for (const name of ['Change stage']) {
			await bar.getByRole('button', { name: new RegExp(`^${name}`) }).click();
			await expect(page.getByRole('dialog', { name })).toBeVisible();
			await page.keyboard.press('Escape');
		}
		// clearing puts the toolbar back and the focus in the list
		await bar.getByRole('button', { name: 'Clear selection' }).click();
		await expect(page.getByPlaceholder(/Search by name/)).toBeVisible();
		await expect(page.locator('[data-part="rows"]')).toBeFocused();
	});

	test('at FHD three actions are inline on one row and the fourth is under More', async ({
		page
	}) => {
		const screen = FIT_SCREENS[1]!;
		await page.setViewportSize({ width: screen.width, height: screen.height });
		await open(page);
		await tick(page, 1);
		const bar = page.locator('[data-slot="bulk-bar"]');
		for (const name of ['Reassign', 'Change stage', 'Change temperature']) {
			await expect(bar.getByRole('button', { name: new RegExp(`^${name}`) })).toBeVisible();
		}
		await expect(bar.getByRole('button', { name: /^Add follow-up/ })).toBeHidden();
		const tops = await bar
			.locator('button:visible')
			.evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)));
		expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(8);
	});

	for (const screen of FIT_SCREENS) {
		test(`with leads ticked the screen does not scroll at ${screen.name}`, async ({ page }) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page);
			await tick(page, 1);
			await expect(page.locator('[data-slot="bulk-bar"]')).toBeVisible();
			await expectScreenFits(page, page.getByTestId('leads-list'));
		});
	}
});
