import { expect, test } from './helpers/test';
import { listMockCalls, registerMock, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { expectScreenFits, FIT_SCREENS } from './helpers/screens';
import { TEST_MEMBERSHIP_ID } from './helpers/fake-jwt';
import { fake } from '../support/fake/playwright';
import {
	SalesTargetHistoryResponse,
	SalesTargetNode,
	SalesTargetVersion,
	SalesTargetsResponse,
	type SalesTargetNode as SalesTargetNodeType
} from '../../src/lib/api/generated/openapi-zod';

/**
 * The Targets report (/reports/targets/{view}): the tree of the caller's scope against its targets, one member
 * open beside it, and the grid that sets a month.
 *
 *   Tree:    the caller's own tree first, each row the roll-up of the member's team (Go adds it up).
 *   Detail:  the member's own four numbers; the versions of a one-month plan.
 *   Set:     only the plans that changed are sent, each with the version read; Go answers the saved board.
 *   Gate:    "Set targets" is offered to `orders.targets.manage` only.
 *   Fit:     no scroll of the screen from 1280 x 585 up.
 */

const BOARD = '/api/v1/sales-targets';
const MANAGER = TEST_MEMBERSHIP_ID;
const ASHA = '00000000-0000-4000-8000-0000000000a1';
const BINA = '00000000-0000-4000-8000-0000000000b1';
const READ = ['orders.orders.read'];
const MANAGE = [...READ, 'orders.targets.manage'];

const period = () => {
	const now = new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const node = (over: Partial<SalesTargetNodeType>) =>
	fake(SalesTargetNode, {
		active: true,
		depth: 1,
		reports_to: MANAGER,
		products: [],
		version: 1,
		...over
	});

const board = (from = period(), to = from) =>
	fake(SalesTargetsResponse, {
		basis: 'billed',
		from,
		to,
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
				version: 0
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

test.describe('Targets', () => {
	test('shows the caller’s tree with each row’s roll-up, and a member’s numbers beside it', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await registerMocks([
			{ method: 'GET', path: BOARD, status: 200, body: board() },
			{
				method: 'GET',
				path: `${BOARD}/${ASHA}/${period()}/history`,
				status: 200,
				body: fake(SalesTargetHistoryResponse, {
					membership_id: ASHA,
					period: period(),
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
		await expect(list.getByText('Asha Rao')).toBeVisible();

		await list.getByText('Asha Rao').click();
		const detail = page.getByTestId('target-detail');
		await expect(detail.getByRole('heading', { name: 'Asha Rao' })).toBeVisible();
		await expect(detail.getByText('₹6,50,000.00', { exact: true })).toBeVisible(); // her own target
		await expect(detail.getByTestId('target-products').getByText('60 of 100 boxes')).toBeVisible();
		await expect(detail.getByTestId('target-versions').getByText(/v1: ₹6,50,000.00/)).toBeVisible();
	});

	test('a member without a targets permission has no “Set targets” section', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: READ });
		await registerMocks([{ method: 'GET', path: BOARD, status: 200, body: board() }]);
		await page.goto('/reports/targets/month');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const nav = page.getByRole('navigation', { name: 'Targets views' });
		await expect(nav.getByRole('link', { name: 'This month' })).toBeVisible();
		await expect(nav.getByRole('link', { name: 'Set targets' })).toHaveCount(0);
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
			{ method: 'PUT', path: `${BOARD}/${period()}`, status: 200, body: saved }
		]);
		await page.goto('/reports/targets/set');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();

		const field = page.getByRole('spinbutton', { name: 'Bina Shah' });
		await expect(field).toBeVisible();
		await field.fill('4,00,000');
		await field.press('Enter');
		await page.getByRole('button', { name: 'Save targets' }).click();

		await expect
			.poll(async () => (await listMockCalls()).filter((c) => c.method === 'PUT').length)
			.toBe(1);
		const put = (await listMockCalls()).find((c) => c.method === 'PUT')!;
		expect(JSON.parse(put.body)).toEqual({
			plans: [{ membership_id: BINA, value_paise: 40_000_000, expected_version: 1 }]
		});
	});

	test('says so when a plan changed meanwhile (409)', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await registerMocks([
			{ method: 'GET', path: BOARD, status: 200, body: board() },
			{
				method: 'PUT',
				path: `${BOARD}/${period()}`,
				status: 409,
				body: {
					type: 'https://leadkart.api/errors/target_version_conflict',
					title: 'Conflict',
					status: 409,
					error: 'target_version_conflict',
					message: 'the target changed since it was loaded',
					membership_id: BINA,
					current_version: 3
				}
			}
		]);
		await page.goto('/reports/targets/set');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const field = page.getByRole('spinbutton', { name: 'Bina Shah' });
		await field.fill('5,00,000');
		await field.press('Enter');
		await page.getByRole('button', { name: 'Save targets' }).click();
		await expect(
			page.getByRole('alert').getByText(/changed since you opened this page/i)
		).toBeVisible();
	});

	test('a rep with no target sees the empty tree message', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: READ });
		await registerMock({
			method: 'GET',
			path: BOARD,
			status: 200,
			body: fake(SalesTargetsResponse, { basis: 'billed', from: period(), to: period(), nodes: [] })
		});
		await page.goto('/reports/targets/month');
		await expect(page.getByText('No targets yet')).toBeVisible();
	});

	for (const screen of FIT_SCREENS) {
		test(`fits ${screen.name} with no scroll of the screen`, async ({ page }) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
			await registerMocks([{ method: 'GET', path: BOARD, status: 200, body: board() }]);
			await page.goto('/reports/targets/month');
			await expectScreenFits(page, page.getByTestId('targets-list').getByText('Asha Rao'));
		});
	}
});
