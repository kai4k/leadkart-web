import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import {
	handoverPreviewRead,
	holdingsReads,
	memberReads,
	NO_LEAVER_REPORTS
} from './helpers/member-reads';
import { fake } from '../support/fake/playwright';
import {
	ActivatedUserDto,
	ActivateUsersResponse,
	ReactivateUserResponse
} from '../../src/lib/api/generated/openapi-zod';

/**
 * Team: what the member pane offers per state (Active, Inactive, Left). The mock stands for Go; what the web sends
 * is read back from the call log.
 */

const ID = '00000000-0000-4000-8000-000000000a10';
const PERMISSIONS = [
	'tenant.admin',
	'identity.users.view',
	'identity.users.update',
	'identity.users.deactivate',
	'identity.users.reactivate',
	'identity.roles.view'
];

const member = (status: 'active' | 'inactive' | 'left') =>
	fakeUserDto({
		membership_id: ID,
		person_id: '00000000-0000-4000-8000-000000000a11',
		tenant_id: TEST_TENANT_ID,
		email: 'dev@sunrisepharma.in',
		first_name: 'Dev',
		last_name: 'Nair',
		status
	});

async function openMember(page: Page, status: 'active' | 'inactive' | 'left') {
	const dev = member(status);
	await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
	await registerMocks([
		{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
		NO_LEAVER_REPORTS,
		{
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: {
				users: [dev],
				has_more: false,
				status_counts: { active: 0, inactive: 0, left: 0, [status]: 1 }
			}
		},
		{ method: 'GET', path: `/api/v1/users/${ID}`, status: 200, body: dev },
		...memberReads(ID),
		{
			method: 'GET',
			path: '/api/v1/users',
			query: { reports_to: ID },
			status: 200,
			body: { users: [], has_more: false }
		}
	]);
	await page.goto(`/settings/users?status=${status}`);
	await page.waitForSelector('html[data-hydrated="true"]');
	await page.getByRole('button', { name: /Dev Nair/ }).click();
	await expect(page.getByTestId('member-detail')).toBeVisible();
}

test.describe('Team: a member by state', () => {
	test.describe.configure({ mode: 'parallel' });

	test('switch off asks a reason and shows Inactive', async ({ page }) => {
		await openMember(page, 'active');
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/users/${ID}/switch-offs`,
				status: 200,
				body: member('inactive')
			}
		]);
		const pane = page.getByTestId('member-detail');
		await pane.getByRole('button', { name: 'Switch off' }).click();
		const dialog = page.getByRole('alertdialog');
		await expect(dialog).toContainText('Switch off Dev Nair?');
		await expect(dialog).toContainText(
			"They can't sign in until you activate them. Their leads, tasks and reports stay with them."
		);
		await dialog.getByLabel(/reason/i).fill('On long leave');
		await dialog.getByRole('button', { name: 'Switch off' }).click();
		await expect(pane.getByText('Inactive', { exact: true })).toBeVisible();
		const post = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path.endsWith('/switch-offs')
		);
		expect(JSON.parse(post?.body ?? '{}')).toEqual({ reason: 'On long leave' });
	});

	test('an inactive member offers Activate and Mark as left', async ({ page }) => {
		await openMember(page, 'inactive');
		const pane = page.getByTestId('member-detail');
		await expect(pane.getByRole('button', { name: 'Activate' })).toBeVisible();
		await expect(pane.getByRole('button', { name: 'Mark as left' })).toBeVisible();
		await expect(pane.getByRole('button', { name: 'Switch off' })).toHaveCount(0);
		await expect(pane.getByRole('button', { name: 'Reactivate' })).toHaveCount(0);
	});

	// a login is (company, email) (ADR 0079 amendment, 2026-12-09): every reactivated member gets this company's own
	test('a left member offers Reactivate, and comes back with a temporary password shown once', async ({
		page
	}) => {
		await openMember(page, 'left');
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/users/${ID}/reactivate`,
				status: 201,
				body: fake(ReactivateUserResponse, { temporary_password: 'Calm-Heron-Maple-4821' }),
				headers: { 'cache-control': 'no-store' }
			}
		]);
		const pane = page.getByTestId('member-detail');
		await expect(pane.getByRole('button', { name: 'Mark as left' })).toHaveCount(0);
		await pane.getByRole('button', { name: 'Reactivate' }).click();
		const dialog = page.getByRole('dialog');
		await expect(dialog).not.toContainText('another company');
		await dialog.getByRole('button', { name: 'Reactivate' }).click();
		await expect(page.getByTestId('temporary-password')).toHaveText('Calm-Heron-Maple-4821');
		await expect(dialog).not.toContainText('existing password');
	});

	test("mark as left keeps today's hand-over dialog", async ({ page }) => {
		await openMember(page, 'inactive');
		await registerMocks([handoverPreviewRead(ID), ...holdingsReads(ID, { leads: 4, tasks: 1 })]);
		await page.getByTestId('member-detail').getByRole('button', { name: 'Mark as left' }).click();
		const dialog = page.getByRole('dialog');
		await expect(dialog).toContainText('Mark Dev Nair as left');
		await expect(page.getByTestId('handover-counts')).toBeVisible();
		await expect(dialog.getByRole('radio', { name: /their team lead/i })).toBeChecked();
		await expect(dialog.getByRole('button', { name: 'Mark as left' })).toBeVisible();
	});
});

// Below 760 px the member opens as a sheet over the list (one pane), and its Back control closes it through the pane
// selection, which asks the leave guards first (b61c6c49). Declining keeps the sheet and what it holds.
test.describe('Team: one pane, the sheet closed while an activation runs', () => {
	test.use({ viewport: { width: 700, height: 800 } });

	test('declining the leave prompt keeps the sheet open, and the password arrives in it', async ({
		page
	}) => {
		await openMember(page, 'inactive');
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/users/activations',
				status: 200,
				headers: { 'cache-control': 'no-store' },
				body: fake(ActivateUsersResponse, {
					activated: [
						fake(ActivatedUserDto, {
							membership_id: ID,
							name: 'Dev Nair',
							temporary_password: 'Tmp-Dev-4Kp2-8wQz'
						})
					],
					skipped: [],
					remaining: 0,
					not_allowed: 0
				})
			}
		]);
		// the activation's call is held until the prompt has been answered: it is running meanwhile
		let release!: () => void;
		const held = new Promise<void>((resolve) => (release = resolve));
		await page.route('**/api/v1/users/activations', async (route) => {
			await held;
			await route.continue();
		});

		const sheet = page.getByRole('dialog').filter({ has: page.getByTestId('member-detail') });
		await expect(sheet).toBeVisible();
		await sheet.getByRole('button', { name: 'Activate' }).click();

		let asked = '';
		page.once('dialog', (d) => {
			asked = d.message();
			void d.dismiss();
		});
		await sheet.getByRole('button', { name: 'Back' }).click();
		await expect.poll(() => asked).toContain('the passwords cannot be shown again');
		await expect(sheet).toBeVisible();
		await expect(sheet.getByTestId('member-detail')).toContainText('Dev Nair');

		release();
		await expect(page.getByTestId('temporary-password')).toHaveText('Tmp-Dev-4Kp2-8wQz');
	});
});
