import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { resetMock, registerMocks, registerMock, listMockCalls } from './helpers/mock';
import { memberReads } from './helpers/member-reads';
import { fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { fakeUserHandover } from '../support/fake/playwright';

/**
 * ADR 0077: the deactivate dialog shows what the act settles and sends the plan with it; a leaver's page shows
 * what became of their work. The Go side is held by its own e2e; here the mock stands for it.
 */

const LEAVER = fakeUserDto({
	membership_id: '00000000-0000-4000-8000-00000000010d',
	person_id: '00000000-0000-4000-8000-00000000010e',
	tenant_id: TEST_TENANT_ID,
	email: 'alice@acme.test',
	first_name: 'Alice',
	last_name: 'Anderson',
	designation: 'Sales Lead',
	department: 'Sales'
});

async function signIn(page: Page) {
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: [
			'tenant.admin',
			'identity.users.view',
			'identity.users.manage',
			'identity.roles.view'
		]
	});
	await registerMock({ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } });
}

test.describe('Leaver handover', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the dialog counts what it settles and sends the chosen plan', async ({ page }) => {
		await signIn(page);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [LEAVER], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/users/${LEAVER.membership_id}`, status: 200, body: LEAVER },
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: LEAVER.membership_id },
				status: 200,
				body: { users: [], has_more: false }
			},
			{
				method: 'GET',
				path: `/api/v1/users/${LEAVER.membership_id}/handover-preview`,
				status: 200,
				body: {
					effective_manager: '00000000-0000-4000-8000-0000000001ff',
					direct_reports: 2,
					pending_requests_raised: 1,
					requests_waiting_on_them: 0,
					auto_candidates: 3
				}
			},
			...memberReads(LEAVER.membership_id),
			{
				method: 'POST',
				path: `/api/v1/users/${LEAVER.membership_id}/deactivate`,
				status: 200,
				body: { ...LEAVER, status: 'inactive' }
			}
		]);
		await page.goto('/settings/users');
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		await page.getByRole('button', { name: /^deactivate$/i }).click();

		const tray = page.getByTestId('handover-counts');
		await expect(tray).toContainText('2 people report to them');
		await expect(tray).toContainText('1 permission request they raised will be cancelled');
		await expect(page.getByRole('radio', { name: /their team lead/i })).toBeChecked();
		await page.getByRole('radio', { name: /auto-assign/i }).check();
		await expect(page.getByText(/lightest-loaded of 3 teammates/i)).toBeVisible();

		await page.getByLabel(/reason/i).fill('Left the company');
		await page
			.getByRole('alertdialog')
			.getByRole('button', { name: /^deactivate$/i })
			.click();
		await expect(page.getByText(/member deactivated/i)).toBeVisible({ timeout: 5000 });

		const post = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path.endsWith('/deactivate')
		);
		expect(JSON.parse(post?.body ?? '{}')).toEqual({
			reason: 'Left the company',
			handover: { work: { to: 'auto' } }
		});
	});

	test('a leaver whose work is still moving shows the handover tray', async ({ page }) => {
		await signIn(page);
		const leaver = {
			...LEAVER,
			status: 'inactive' as const,
			handover: fakeUserHandover({
				status: 'running',
				requests_cancelled: 1,
				reports: { moved: 2, skipped: 0 },
				work: [{ kind: 'leads', chosen: 'auto', assigned: 40, left: 0 }]
			})
		};
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [leaver], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/users/${LEAVER.membership_id}`, status: 200, body: leaver },
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: LEAVER.membership_id },
				status: 200,
				body: { users: [], has_more: false }
			},
			...memberReads(LEAVER.membership_id)
		]);
		await page.goto('/settings/users?status=inactive');
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		const tray = page.getByTestId('handover-tray');
		await expect(tray.getByTestId('handover-row-leads')).toContainText('40 moved');
		await expect(tray.getByTestId('handover-row-tasks')).toContainText('Moving now');
		await expect(tray).toContainText('1 permission request cancelled, requester left');
		await expect(tray).toContainText('2 reports moved');
	});
});
