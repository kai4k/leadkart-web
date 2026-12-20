import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerOutOfContract, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { appOrigin } from './helpers/worker-ports';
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
		// More lists only what is not inline: Add follow-up, never an action that is already a button
		await bar.getByRole('button', { name: 'More actions' }).click();
		await expect(page.getByRole('menuitem')).toHaveText(['Add follow-up']);
		await page.keyboard.press('Escape');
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

	test('after a reassign that skips nothing focus is on the rows, not the page', async ({
		page
	}) => {
		await open(page, MANAGE, 6);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/users/search',
				status: 200,
				body: {
					members: [
						fakeMemberHit({
							membership_id: U(90),
							display_name: 'Asha Rao',
							status: 'active'
						})
					]
				}
			},
			{
				method: 'POST',
				path: '/api/v1/crm/leads/bulk-assign',
				status: 200,
				body: fake(BulkAssignLeadsResponse, { assigned: 2, skipped: [], remaining: 0 })
			}
		]);
		await open(page, MANAGE, 6);
		await tick(page, 1);
		await tick(page, 2);
		await page.getByRole('button', { name: /^Reassign/ }).click();
		await page.getByRole('combobox', { name: 'New owner' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Asha', { delay: 30 });
		await page.getByRole('option', { name: /Asha Rao/ }).click();
		await page.getByLabel(/reason/i).fill('Closer to Indore');
		// the two leads are Asha's now: the list Go answers next no longer holds them
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: fakePage((i) => lead(i + 3), 4, { sort: 'created:desc' })
			}
		]);
		await page.getByRole('button', { name: 'Reassign', exact: true }).last().click();
		await expect(page.locator('[data-slot="bulk-bar"]')).toHaveCount(0);
		// the dialog shows what happened; its Done closes it, and focus goes to the rows, not the page
		await page
			.getByRole('dialog')
			.getByRole('button', { name: /^(Done|Close)/ })
			.first()
			.click();
		await expect(page.locator('[data-part="rows"]')).toBeFocused();
	});

	test('a change sent again after a lost answer is the same command; another body is another', async ({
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
		await send('negotiation');
		const ids = (await posts('/api/v1/crm/leads/stage-changes')).map((c) => c['x-command-id']);
		expect(ids).toHaveLength(3);
		expect(ids[0]).toBe(ids[1]);
		expect(ids[2]).not.toBe(ids[0]);
	});

	test('a dialog closed after a lost answer and opened again sends the same change as the same command', async ({
		page
	}) => {
		await open(page, MANAGE, 6);
		await registerOutOfContract({
			method: 'POST',
			path: '/api/v1/crm/leads/stage-changes',
			status: 502,
			body: { type: 'about:blank', title: 'Bad gateway', status: 502 }
		});
		await tick(page, 1);
		await tick(page, 2);
		const sendStage = async () => {
			await page.getByRole('button', { name: /^Change stage/ }).click();
			const dialog = page.getByRole('dialog', { name: 'Change stage' });
			await dialog.getByLabel('Stage').selectOption('interested');
			await dialog.getByRole('button', { name: 'Change stage' }).click();
			return dialog;
		};
		const dialog = await sendStage();
		await expect.poll(async () => (await posts('/api/v1/crm/leads/stage-changes')).length).toBe(1);
		await dialog.getByRole('button', { name: 'Cancel' }).click();
		await page
			.getByRole('alertdialog')
			.getByRole('button', { name: 'Discard', exact: true })
			.click();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await sendStage();
		await expect.poll(async () => (await posts('/api/v1/crm/leads/stage-changes')).length).toBe(2);
		const ids = (await posts('/api/v1/crm/leads/stage-changes')).map((c) => c['x-command-id']);
		expect(ids[1]).toBe(ids[0]);
	});
});

test.describe('Leads: the bulk bar beside the side dock', () => {
	test('no control overlaps another and the clear button keeps its target size, with the dock on the side', async ({
		page
	}) => {
		const ui = Buffer.from(
			JSON.stringify({
				v: 2,
				mode: 'light',
				palette: 'iris',
				dock: 'side',
				autoHideDock: 'off',
				density: 'comfortable',
				transparency: 'glass'
			})
		).toString('base64url');
		await page.context().addCookies([{ name: 'lk_ui', value: ui, url: appOrigin() }]);
		await open(page);
		await tick(page, 1);
		await tick(page, 2);
		const boxes = await page
			.locator('[data-slot="bulk-bar"] [data-bulk-action], [data-bulk-more], [data-bulk-clear]')
			.evaluateAll((els) =>
				els.map((e) => {
					const r = e.getBoundingClientRect();
					return { left: r.left, right: r.right, width: r.width, height: r.height };
				})
			);
		expect(boxes.length).toBeGreaterThanOrEqual(3);
		const sorted = [...boxes].sort((p, q) => p.left - q.left);
		for (let i = 1; i < sorted.length; i++) {
			expect(
				sorted[i]!.left,
				'a control starts after the previous one ends'
			).toBeGreaterThanOrEqual(sorted[i - 1]!.right);
		}
		const clear = boxes.at(-1)!;
		expect(Math.min(clear.width, clear.height)).toBeGreaterThanOrEqual(24);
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
