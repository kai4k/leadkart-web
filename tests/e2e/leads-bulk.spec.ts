import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerOutOfContract, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { expectScreenFits, FIT_SCREENS } from './helpers/screens';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import {
	fake,
	fakeBulkChange,
	fakeLead,
	fakeMemberHit,
	fakePage
} from '../support/fake/playwright.ts';
import { BulkAssignLeadsResponse } from '../../src/lib/api/generated/openapi-zod.ts';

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
			body: fakePage((i) => lead(i + 1), rows, { sort: 'created:desc' })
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
				body: fakeBulkChange({
					changed: 1,
					skipped: [
						{ lead_id: U(2), code: 'stage_not_allowed' },
						{ lead_id: U(3), code: 'unchanged' }
					]
				})
			}
		]);
		await tick(page, 1);
		await tick(page, 2);
		await tick(page, 3);
		await page.getByRole('button', { name: 'Change stage' }).click();
		const dialog = page.getByRole('dialog', { name: 'Change stage' });
		await dialog.getByLabel('Stage').selectOption('interested');
		await dialog.getByRole('button', { name: 'Change stage' }).click();
		await expect(
			page.getByText('1 changed, 2 skipped (1 cannot go back or skip a stage, 1 already set)')
		).toBeVisible();
		const [call] = await posts('/api/v1/crm/leads/stage-changes');
		expect(JSON.parse(call!.body)).toEqual({
			lead_ids: [U(1), U(2), U(3)],
			stage: 'interested'
		});
		expect(call!['x-command-id']).toMatch(/^[0-9a-f-]{36}$/);
		await expect(page.getByRole('checkbox', { name: /Lead number 2/ })).toBeChecked();
		await expect(page.getByRole('checkbox', { name: /Lead number 1/ })).not.toBeChecked();
		// a lead already at the stage is done, not ticked again
		await expect(page.getByRole('checkbox', { name: /Lead number 3/ })).not.toBeChecked();
	});

	// Go 5bb: a page may be short and have more; the leads on pages that came one after the other are one list, so a
	// bulk change takes the ticks from both
	test('ticks made across a short page and the one after it go in one call', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: { items: [lead(1), lead(2)], has_more: true, next_cursor: 'c1', sort: 'created:desc' }
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				query: { cursor: 'c1' },
				status: 200,
				body: { items: [lead(3)], has_more: false, sort: 'created:desc' }
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
			},
			{
				method: 'POST',
				path: '/api/v1/crm/leads/stage-changes',
				status: 200,
				body: fakeBulkChange({ changed: 2, skipped: [] })
			}
		]);
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await page.goto('/leads/all');
		await page.waitForSelector('html[data-hydrated="true"]');
		await tick(page, 1);
		await expect(page.getByRole('checkbox', { name: /Lead number 3/ })).toBeVisible();
		await expect(page.getByRole('checkbox', { name: /Lead number 1/ })).toBeChecked();
		await tick(page, 3);
		await page.getByRole('button', { name: 'Change stage' }).click();
		const dialog = page.getByRole('dialog', { name: 'Change stage' });
		await dialog.getByLabel('Stage').selectOption('interested');
		await dialog.getByRole('button', { name: 'Change stage' }).click();
		await expect(page.getByText('2 changed')).toBeVisible();
		const [call] = await posts('/api/v1/crm/leads/stage-changes');
		expect(JSON.parse(call!.body)).toEqual({ lead_ids: [U(1), U(3)], stage: 'interested' });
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
		await expect(list.getByPlaceholder(/Search by name/)).toBeHidden();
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

	for (const screen of FIT_SCREENS) {
		test(`with leads ticked the screen does not scroll at ${screen.name}`, async ({ page }) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page);
			await tick(page, 1);
			await expect(page.locator('[data-slot="bulk-bar"]')).toBeVisible();
			await expectScreenFits(page, page.getByTestId('leads-list'));
		});
	}

	test('after a stage change that skips nothing the selection is gone and focus is on the rows, not the page', async ({
		page
	}) => {
		await open(page, MANAGE, 6);
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/crm/leads/stage-changes',
				status: 200,
				body: fakeBulkChange({ changed: 2, skipped: [] })
			}
		]);
		await tick(page, 1);
		await tick(page, 2);
		await page.getByRole('button', { name: /^Change stage/ }).click();
		const dialog = page.getByRole('dialog', { name: 'Change stage' });
		await dialog.getByLabel('Stage').selectOption('interested');
		await dialog.getByRole('button', { name: 'Change stage' }).click();
		await expect(page.getByText('2 changed')).toBeVisible();
		await expect(page.locator('[data-slot="bulk-bar"]')).toHaveCount(0);
		await expect(page.locator('[data-part="rows"]')).toBeFocused();
	});

	test('a change sent again after a lost answer is the same command; a reopened form is another', async ({
		page
	}) => {
		await open(page, MANAGE, 6);
		// a gateway failure is the proxy's, not Go's contract: the answer is lost, the change may have been made
		await registerOutOfContract({
			method: 'POST',
			path: '/api/v1/crm/leads/stage-changes',
			status: 502,
			body: { type: 'about:blank', title: 'Bad gateway', status: 502 }
		});
		await tick(page, 1);
		await tick(page, 2);
		await page.getByRole('button', { name: /^Change stage/ }).click();
		const dialog = page.getByRole('dialog', { name: 'Change stage' });
		let sent = 0;
		const send = async (stage: string) => {
			await dialog.getByLabel('Stage').selectOption(stage);
			await dialog.getByRole('button', { name: 'Change stage' }).click();
			await expect
				.poll(async () => (await posts('/api/v1/crm/leads/stage-changes')).length)
				.toBe(++sent);
		};
		await send('interested');
		await send('interested');
		// changed in the same form: still that intent (Go refuses the id for another body)
		await send('negotiation');
		await page.keyboard.press('Escape');
		await page
			.getByRole('alertdialog')
			.getByRole('button', { name: 'Discard', exact: true })
			.click();
		await expect(dialog).toHaveCount(0);
		await page.getByRole('button', { name: /^Change stage/ }).click();
		await send('negotiation');
		const ids = (await posts('/api/v1/crm/leads/stage-changes')).map((c) => c['x-command-id']);
		expect(ids).toHaveLength(4);
		expect(new Set(ids.slice(0, 3)).size).toBe(1);
		expect(ids[3]).not.toBe(ids[0]);
	});
});

test.describe('Dialogs: leaving with unsaved input', () => {
	test('Escape, then Discard, leaves the page answering clicks', async ({ page }) => {
		await open(page);
		await tick(page, 1);
		await page.getByRole('button', { name: 'Change stage' }).click();
		const dialog = page.getByRole('dialog', { name: 'Change stage' });
		await dialog.getByLabel('Stage').selectOption('interested');
		await page.keyboard.press('Escape');
		await page
			.getByRole('alertdialog')
			.getByRole('button', { name: 'Discard', exact: true })
			.click();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await expect(page.getByRole('alertdialog')).toHaveCount(0);
		// the page takes a real click again: nothing left a body that ignores the pointer
		await tick(page, 2);
		await expect(page.getByRole('checkbox', { name: /Lead number 2\b/ })).toBeChecked();
		expect(await page.evaluate(() => document.body.style.pointerEvents)).toBe('');
	});
});

test.describe('Leads: hand out the unassigned pool', () => {
	const POOL = ['crm.leads.read', 'crm.leads.read_unassigned', 'crm.leads.assign'];
	const unassigned = (n: number) => ({ ...lead(n), assignee_membership_id: undefined });
	const people = [
		fakeMemberHit({ membership_id: U(90), display_name: 'Asha Rao', status: 'active' }),
		fakeMemberHit({ membership_id: U(91), display_name: 'Ravi Shah', status: 'active' })
	];
	async function openPool(page: Page) {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: fakePage((i) => unassigned(i + 1), 4, { sort: 'created:desc' })
			},
			{ method: 'GET', path: '/api/v1/users/search', status: 200, body: { members: people } },
			{
				method: 'POST',
				path: '/api/v1/crm/leads/bulk-assign',
				status: 200,
				body: fake(BulkAssignLeadsResponse, { assigned: 2, skipped: [], remaining: 0 })
			}
		]);
		await signInAsTier(page, { tier: 'tenant-user', permissions: POOL });
		await page.goto('/leads/unassigned');
		await page.waitForSelector('html[data-hydrated="true"]');
	}
	async function addPerson(page: Page, name: string) {
		await page.getByRole('combobox', { name: 'Hand out to' }).click();
		await page
			.getByRole('combobox', { name: /filter/i })
			.pressSequentially(name.slice(0, 4), { delay: 30 });
		await page.getByRole('option', { name: new RegExp(name) }).click();
	}

	test('splits the ticked leads evenly: one assign write per person, in the same bar as Reassign', async ({
		page
	}) => {
		await openPool(page);
		await tick(page, 1);
		await tick(page, 2);
		await tick(page, 3);
		await tick(page, 4);
		await expect(page.getByRole('button', { name: /^Reassign/ })).toBeVisible();
		await page.getByRole('button', { name: /^Hand out/ }).click();
		await addPerson(page, 'Asha Rao');
		await addPerson(page, 'Ravi Shah');
		await expect(page.getByTestId('distribute-plan')).toContainText(
			'4 leads, about 2 each to 2 people'
		);
		await page.getByRole('button', { name: 'Hand out', exact: true }).last().click();
		await expect(page.getByRole('dialog', { name: 'Hand out leads' })).toContainText('handed out');
		const sent = (await posts('/api/v1/crm/leads/bulk-assign')).map((c) => JSON.parse(c.body));
		expect(sent).toHaveLength(2);
		expect(sent[0]).toMatchObject({ to_assignee_membership_id: U(90), lead_ids: [U(1), U(2)] });
		expect(sent[1]).toMatchObject({ to_assignee_membership_id: U(91), lead_ids: [U(3), U(4)] });
	});

	test('is not offered outside Unassigned or without assign', async ({ page }) => {
		await open(page);
		await tick(page, 1);
		await expect(page.getByRole('button', { name: /^Hand out/ })).toHaveCount(0);
	});
});
