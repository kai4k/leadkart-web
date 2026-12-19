import { expect, test } from './helpers/test';
import { listMockCalls, registerMock, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { SCREEN_SAMPLES } from './helpers/screens';
import { TEST_MEMBERSHIP_ID } from './helpers/fake-jwt';
import { FAKE_NOW, fake, fakeMemberHit, type Overrides } from '../support/fake/playwright';
import {
	SalesTargetHistoryResponse,
	SalesTargetNode,
	SalesTargetVersion,
	SalesTargetsResponse
} from '../../src/lib/api/generated/openapi-zod';
import { addMonths, calendarAt, openMonthsOf } from '../../src/lib/features/targets/view-models';
import { formatPeriodLong as monthName } from '../../src/lib/utils/format';

/**
 * The Targets report (/reports/targets/{view}, /reports/targets/set): the tree of the caller's scope against its
 * targets, one member open beside it, and the grid that sets a month.
 *
 *   Tree:    the caller's own tree first, each row the roll-up of the member's team (Go adds it up).
 *   Detail:  the member's own four numbers; the versions of a one-month plan.
 *   Set:     the rows are Go's `can_set`; only the plans that changed are sent, each with the version read; Go
 *            answers the saved board. "Copy last month" never clears a member who had none.
 *   Spread:  one call across the quarter's open months, all or nothing.
 *   Gate:    "Set targets" is offered, and routed, to `orders.targets.manage` only.
 *   Fit:     no scroll of the screen from 1280 x 768 up (below, every control reachable): the month view and the grid.
 *
 * The month is the company's (`calendarAt`, the app's own business clock), never the browser's.
 */

const BOARD = '/api/v1/sales-targets';
const MANAGER = TEST_MEMBERSHIP_ID;
const ASHA = '00000000-0000-4000-8000-0000000000a1';
const BINA = '00000000-0000-4000-8000-0000000000b1';
const READ = ['orders.orders.read'];
const MANAGE = [...READ, 'orders.targets.manage'];

// the browser's clock runs from FAKE_NOW (the fixedClock fixture): the spec's month is the page's, never the machine's
const CAL = calendarAt(new Date(FAKE_NOW));
const MONTH = CAL.thisMonth;
const LAST = addMonths(MONTH, -1);

const node = (over: Overrides<typeof SalesTargetNode>) =>
	fake(SalesTargetNode, {
		active: true,
		depth: 1,
		reports_to: MANAGER,
		products: [],
		version: 1,
		can_set: true,
		...over
	});

const board = (from = MONTH, to = from) =>
	fake(SalesTargetsResponse, {
		basis: 'billed',
		from,
		to,
		current_period: MONTH,
		current_day: CAL.day,
		may_edit_past: false,
		nodes: [
			node({
				membership_id: MANAGER,
				name: 'Meera Joshi',
				depth: 0,
				reports_to: undefined,
				target_paise: null,
				achieved_paise: 0,
				team_target_paise: 95_000_000,
				team_achieved_paise: 67_000_000,
				version: 0,
				can_set: false
			}),
			node({
				membership_id: ASHA,
				name: 'Asha Rao',
				target_paise: 65_000_000,
				achieved_paise: 51_000_000,
				team_target_paise: 65_000_000,
				team_achieved_paise: 51_000_000,
				products: [
					{
						product_id: '00000000-0000-4000-8000-0000000000c1',
						name: 'Azee 250',
						target_qty: 100,
						sold_qty: 60
					}
				]
			}),
			node({
				membership_id: BINA,
				name: 'Bina Shah',
				target_paise: 30_000_000,
				achieved_paise: 16_000_000,
				team_target_paise: 30_000_000,
				team_achieved_paise: 16_000_000
			})
		]
	});

const puts = async () => (await listMockCalls()).filter((c) => c.method === 'PUT');

test.describe('Targets', () => {
	test('shows the caller’s tree with each row’s roll-up, and a member’s numbers beside it', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await registerMocks([
			{ method: 'GET', path: BOARD, status: 200, body: board() },
			{
				method: 'GET',
				path: `${BOARD}/${ASHA}/${MONTH}/history`,
				status: 200,
				body: fake(SalesTargetHistoryResponse, {
					membership_id: ASHA,
					period: MONTH,
					versions: [
						fake(SalesTargetVersion, {
							version: 1,
							value_paise: 65_000_000,
							changed_by_name: 'Meera Joshi',
							reason: undefined,
							products: []
						})
					]
				})
			}
		]);
		await page.goto('/reports/targets');
		await page.waitForURL(/\/reports\/targets\/month$/);
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();

		const list = page.getByTestId('targets-list');
		await expect(list.getByText('Meera Joshi')).toBeVisible();
		await expect(list.getByText('₹6.7L of ₹9.5L')).toBeVisible(); // the manager's team, rolled up by Go
		await expect(list.getByText('Billed, net of returns')).toBeVisible(); // the basis, in words
		await expect(list.getByText('Asha Rao')).toBeVisible();

		await list.getByText('Asha Rao').click();
		const detail = page.getByTestId('target-detail');
		await expect(detail.getByRole('heading', { name: 'Asha Rao' })).toBeVisible();
		await expect(detail.getByText('₹6,50,000.00', { exact: true })).toBeVisible(); // her own target
		await expect(detail.getByTestId('target-products').getByText('60 of 100 boxes')).toBeVisible();
		await expect(detail.getByTestId('target-versions').getByText(/v1: ₹6,50,000.00/)).toBeVisible();
		// the related orders are the month's, in the Orders app
		await expect(detail.getByRole('link', { name: /Orders placed in/ })).toHaveAttribute(
			'href',
			new RegExp(`placed_from=${MONTH}-01`)
		);
	});

	test('a member without a targets permission has no “Set targets”, and its route sends them away', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: READ });
		await registerMocks([{ method: 'GET', path: BOARD, status: 200, body: board() }]);
		await page.goto('/reports/targets/month');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const nav = page.getByRole('navigation', { name: 'Targets views' });
		await expect(nav.getByRole('link', { name: 'This month' })).toBeVisible();
		await expect(nav.getByRole('link', { name: 'Set targets' })).toHaveCount(0);

		await page.goto('/reports/targets/set');
		await expect(page).not.toHaveURL(/\/reports\/targets\/set$/);
		await expect(page.getByTestId('set-targets')).toHaveCount(0);
	});

	test('sets a target: only the changed plan is sent, with the version it was read at', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		const saved = board();
		saved.nodes[2]!.target_paise = 40_000_000;
		saved.nodes[2]!.version = 2;
		await registerMocks([
			{ method: 'GET', path: BOARD, status: 200, body: board() },
			{ method: 'PUT', path: `${BOARD}/${MONTH}`, status: 200, body: saved }
		]);
		await page.goto('/reports/targets/set');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();

		// the caller's own row is never offered (Go's can_set)
		await expect(page.getByRole('spinbutton', { name: 'Meera Joshi' })).toHaveCount(0);
		const field = page.getByRole('spinbutton', { name: 'Bina Shah' });
		await expect(field).toBeVisible();
		await field.fill('4,00,000');
		await field.press('Enter');
		await page.getByRole('button', { name: 'Save targets' }).click();

		await expect.poll(async () => (await puts()).length).toBe(1);
		expect(JSON.parse((await puts())[0]!.body)).toEqual({
			plans: [{ membership_id: BINA, value_paise: 40_000_000, expected_version: 1 }]
		});
	});

	test('copies last month only for the members who had a target then, never clearing one (TGR-I9)', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		const lastMonth = board(LAST);
		lastMonth.nodes[1]!.target_paise = null; // Asha had no target last month: hers this month stays
		lastMonth.nodes[2]!.target_paise = 35_000_000; // Bina had ₹3.5L
		await registerMocks([
			{ method: 'GET', path: BOARD, status: 200, body: board() },
			{ method: 'GET', path: BOARD, query: { from: LAST, to: LAST }, status: 200, body: lastMonth },
			{ method: 'PUT', path: `${BOARD}/${MONTH}`, status: 200, body: board() }
		]);
		await page.goto('/reports/targets/set');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const copy = page.getByRole('button', { name: 'Copy last month' });
		await expect(copy).toBeEnabled();
		await copy.click();
		await page.getByRole('button', { name: 'Save targets' }).click();
		await expect.poll(async () => (await puts()).length).toBe(1);
		expect(JSON.parse((await puts())[0]!.body)).toEqual({
			plans: [{ membership_id: BINA, value_paise: 35_000_000, expected_version: 1 }]
		});
	});

	test('asks before a month switch throws unsaved edits away', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await registerMocks([{ method: 'GET', path: BOARD, status: 200, body: board() }]);
		await page.goto('/reports/targets/set');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const field = page.getByRole('spinbutton', { name: 'Bina Shah' });
		await field.fill('5,00,000');
		await field.press('Enter');
		const next = page.getByRole('button', {
			name: new RegExp(`^${monthName(addMonths(MONTH, 1))}$`)
		});
		await next.click();
		const confirm = page.getByRole('alertdialog', { name: 'Discard your changes?' });
		await expect(confirm).toBeVisible();
		await confirm.getByRole('button', { name: 'Keep editing' }).click();
		await expect(field).toHaveValue('500000');
		await next.click();
		await page
			.getByRole('alertdialog', { name: 'Discard your changes?' })
			.getByRole('button', { name: 'Discard and switch' })
			.click();
		await expect(
			page.getByRole('heading', { name: new RegExp(monthName(addMonths(MONTH, 1))) })
		).toBeVisible();
	});

	test('edits a member’s product targets in a sheet; they go with the plan, the value kept', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await registerMocks([
			{ method: 'GET', path: BOARD, status: 200, body: board() },
			{ method: 'PUT', path: `${BOARD}/${MONTH}`, status: 200, body: board() }
		]);
		await page.goto('/reports/targets/set');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page.getByRole('button', { name: '1 product for Asha Rao' }).click();
		const sheet = page.getByRole('dialog', { name: /Product targets: Asha Rao/ });
		await expect(sheet.getByText('Azee 250')).toBeVisible();
		await sheet.getByRole('spinbutton', { name: 'Boxes' }).fill('80');
		await sheet.getByRole('spinbutton', { name: 'Boxes' }).blur(); // commits the typed number
		await sheet.getByRole('button', { name: 'Apply' }).click();
		await expect(sheet).toBeHidden();
		await page.getByRole('button', { name: 'Save targets' }).click();
		await expect.poll(async () => (await puts()).length).toBe(1);
		expect(JSON.parse((await puts())[0]!.body)).toEqual({
			plans: [
				{
					membership_id: ASHA,
					value_paise: 65_000_000,
					lines: [{ product_id: '00000000-0000-4000-8000-0000000000c1', quantity: 80 }],
					expected_version: 1
				}
			]
		});
	});

	test('spreads a quarter number over the months still open in ONE save, each at its month’s version', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		const open = openMonthsOf(MONTH);
		await registerMocks([
			{ method: 'GET', path: BOARD, status: 200, body: board() },
			{ method: 'PUT', path: BOARD, status: 200, body: board(open[0], open[open.length - 1]) }
		]);
		await page.goto('/reports/targets/set');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page.getByRole('button', { name: 'Spread quarter' }).click();
		const sheet = page.getByRole('dialog', { name: 'Spread a quarter' });
		await sheet.getByRole('combobox', { name: 'Member' }).selectOption({ label: 'Asha Rao' });
		await sheet.getByRole('spinbutton', { name: 'Quarter target' }).fill('9,00,000');
		// Enter commits the typed number, then submits the sheet
		await sheet.getByRole('spinbutton', { name: 'Quarter target' }).press('Enter');
		await sheet.getByRole('spinbutton', { name: 'Quarter target' }).press('Enter');
		await expect.poll(async () => (await puts()).length).toBe(1);
		const put = (await puts())[0]!;
		expect(put.path).toBe(BOARD);
		const plans = JSON.parse(put.body).plans as Array<{
			period: string;
			membership_id: string;
			value_paise: number;
			expected_version: number;
		}>;
		// the months still open share the whole quarter number; none is lost
		expect(plans.map((p) => p.period)).toEqual(open);
		expect(plans.reduce((sum, p) => sum + p.value_paise, 0)).toBe(90_000_000);
		expect(plans.every((p) => p.membership_id === ASHA && p.expected_version === 1)).toBe(true);
	});

	test('says so when a plan changed meanwhile (409), keeps the typed value and re-reads the month', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await registerMocks([
			{ method: 'GET', path: BOARD, status: 200, body: board() },
			{
				method: 'PUT',
				path: `${BOARD}/${MONTH}`,
				status: 409,
				body: {
					type: 'https://leadkart.api/errors/target_version_conflict',
					title: 'Conflict',
					status: 409,
					error: 'target_version_conflict',
					message: 'the target changed since it was loaded',
					membership_id: BINA,
					period: MONTH,
					current_version: 3
				}
			}
		]);
		await page.goto('/reports/targets/set');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const field = page.getByRole('spinbutton', { name: 'Bina Shah' });
		await field.fill('5,00,000');
		await field.press('Enter');
		const reads = async () =>
			(await listMockCalls()).filter((c) => c.method === 'GET' && c.path === BOARD).length;
		const before = await reads();
		await page.getByRole('button', { name: 'Save targets' }).click();
		await expect(
			page.getByRole('alert').getByText(/your changes are kept: save again/i)
		).toBeVisible();
		await expect(field).toHaveValue('500000'); // what was typed is kept
		await expect.poll(reads).toBeGreaterThan(before);
	});

	test('a rep with no target sees the empty tree message', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: READ });
		await registerMock({
			method: 'GET',
			path: BOARD,
			status: 200,
			body: fake(SalesTargetsResponse, {
				basis: 'billed',
				from: MONTH,
				to: MONTH,
				current_period: MONTH,
				current_day: CAL.day,
				may_edit_past: false,
				nodes: []
			})
		});
		await page.goto('/reports/targets/month');
		await expect(page.getByText('No targets yet')).toBeVisible();
	});

	test('the toolbar narrows the tree by band, name and team, and sorts it', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await registerMocks([
			{ method: 'GET', path: BOARD, status: 200, body: board() },
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: BINA, display_name: 'Bina Shah', status: 'active' }] }
			},
			{
				method: 'GET',
				path: '/api/v1/users/search',
				status: 200,
				body: { members: [fakeMemberHit({ membership_id: BINA, display_name: 'Bina Shah' })] }
			}
		]);
		await page.goto('/reports/targets/month');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const list = page.getByTestId('targets-list');
		const rows = list.locator('li[data-testid^="target-row-"]');
		await expect(rows).toHaveCount(3);

		await list.getByRole('button', { name: /^Sort/ }).click();
		await page.getByRole('menuitemradio', { name: 'Name A to Z' }).click();
		await expect(rows.first()).toContainText('Asha Rao');

		await list.getByRole('button', { name: 'Filters' }).click();
		await list.getByLabel('Achievement').selectOption({ label: 'Target met' });
		await expect(page).toHaveURL(/band=above/);
		await expect(
			list.getByRole('heading', { name: 'No targets match these filters' })
		).toBeVisible();
		await list.getByRole('button', { name: 'Clear filters' }).click();
		await expect(page).not.toHaveURL(/band=/);
		await expect(rows).toHaveCount(3);

		await list.getByRole('searchbox', { name: 'Search targets by name' }).fill('bina');
		await expect(rows).toHaveCount(1);
		await list.getByRole('searchbox', { name: 'Search targets by name' }).fill('');
		await expect(rows).toHaveCount(3);

		await list.getByRole('combobox', { name: 'Team' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Bina', { delay: 20 });
		await page.getByRole('option', { name: /Bina Shah/ }).click();
		await expect(rows).toHaveCount(1);
		await expect(page).not.toHaveURL(new RegExp(BINA));

		// the search and the team stay out of the URL: Back from another page brings them back
		const search = list.getByRole('searchbox', { name: 'Search targets by name' });
		await search.fill('zzz');
		await expect(rows).toHaveCount(0); // the box has handed its text to the list
		await page.getByRole('link', { name: 'Set targets' }).click();
		await expect(page.getByTestId('set-targets')).toBeVisible();
		await page.goBack();
		await expect(search).toHaveValue('zzz');
		await expect(rows).toHaveCount(0);
		await search.fill('');
		await expect(rows).toHaveCount(1); // the team alone
		await expect(rows).toContainText('Bina Shah');
	});

	for (const screen of SCREEN_SAMPLES) {
		test(`the month view at ${screen.name}: ${screen.promise}`, async ({ page }) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
			await registerMocks([{ method: 'GET', path: BOARD, status: 200, body: board() }]);
			await page.goto('/reports/targets/month');
			await screen.expectScreen(page, page.getByTestId('targets-list').getByText('Asha Rao'));
		});

		test(`the set-targets grid at ${screen.name}: ${screen.promise}`, async ({ page }) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
			const reopens = board();
			reopens.may_edit_past = true; // the tallest toolbar: the earlier-month picker too
			await registerMocks([{ method: 'GET', path: BOARD, status: 200, body: reopens }]);
			await page.goto('/reports/targets/set');
			await screen.expectScreen(page, page.getByRole('spinbutton', { name: 'Bina Shah' }));
		});
	}
});
