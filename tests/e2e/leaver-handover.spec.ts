import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { resetMock, registerMocks, registerMock, listMockCalls } from './helpers/mock';
import { handoverPreviewRead, holdingsReads, memberReads } from './helpers/member-reads';
import { fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { FIT_SCREENS, SHORT_SCREENS } from './helpers/screens';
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
	await registerMock({
		method: 'GET',
		path: '/api/v1/roles',
		status: 200,
		body: { has_more: false, roles: [] }
	});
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
			handoverPreviewRead(LEAVER.membership_id),
			...memberReads(LEAVER.membership_id),
			...holdingsReads(LEAVER.membership_id, { leads: 40, tasks: 3 }),
			{
				method: 'POST',
				path: `/api/v1/users/${LEAVER.membership_id}/departures`,
				status: 200,
				body: { ...LEAVER, status: 'left' }
			}
		]);
		await page.goto('/settings/users');
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		await page.getByRole('button', { name: /^mark as left$/i }).click();

		const tray = page.getByTestId('handover-counts');
		await expect(tray).toContainText('2 people report to them');
		await expect(tray).toContainText('1 permission request they raised will be cancelled');
		await expect(tray.getByTestId('holdings-leads')).toContainText(/They hold \d+ leads/); // the generator adds stages of its own to the open-ended map
		await expect(tray.getByTestId('holdings-tasks')).toContainText('They hold 3 open tasks');
		await expect(page.getByRole('radio', { name: /their team lead/i })).toBeChecked();
		await page.getByRole('radio', { name: /auto-assign/i }).check();
		await expect(page.getByText(/lightest-loaded of 3 teammates/i)).toBeVisible();

		await page.getByLabel(/reason/i).fill('Left the company');
		await page
			.getByRole('dialog')
			.getByRole('button', { name: /^mark as left$/i })
			.click();
		await expect(page.getByText(/member marked as left/i)).toBeVisible({ timeout: 5000 });

		const post = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path.endsWith('/departures')
		);
		expect(JSON.parse(post?.body ?? '{}')).toEqual({
			reason: 'Left the company',
			handover: { work: { to: 'auto' } }
		});
	});

	// a dialog is its own surface: it fits the viewport below the floor too
	for (const screen of [...FIT_SCREENS, ...SHORT_SCREENS]) {
		test(`${screen.name}: the deactivate dialog fits the screen with every field drawn`, async ({
			page
		}) => {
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
				handoverPreviewRead(LEAVER.membership_id),
				...memberReads(LEAVER.membership_id),
				...holdingsReads(LEAVER.membership_id, { leads: 40, tasks: 3 })
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await page.goto('/settings/users');
			await page.getByRole('button', { name: /Alice Anderson/ }).click();
			await page.getByRole('button', { name: /^mark as left$/i }).click();
			await page.getByRole('radio', { name: /someone else/i }).check();
			const dialog = page.getByRole('dialog');
			await expect(dialog.getByTestId('handover-counts')).toBeVisible();
			// the dialog sits inside the screen, nothing scrolls sideways, and its action is reachable
			const box = await dialog.boundingBox();
			expect(box).not.toBeNull();
			expect(box!.x).toBeGreaterThanOrEqual(0);
			expect(box!.y).toBeGreaterThanOrEqual(0);
			expect(box!.x + box!.width).toBeLessThanOrEqual(screen.width);
			expect(box!.y + box!.height).toBeLessThanOrEqual(screen.height);
			await expect(dialog.getByRole('button', { name: /^mark as left$/i })).toBeInViewport();
			const sideways = await page.evaluate(
				() => document.documentElement.scrollWidth > document.documentElement.clientWidth
			);
			expect(sideways).toBe(false);
		});
	}

	test('a leaver whose work is still moving shows the handover tray', async ({ page }) => {
		await signIn(page);
		const leaver = {
			...LEAVER,
			status: 'left' as const,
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
		await page.goto('/settings/users?status=left');
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		const tray = page.getByTestId('handover-tray');
		await expect(tray.getByTestId('handover-row-leads')).toContainText('40 moved');
		await expect(tray.getByTestId('handover-row-tasks')).toContainText('Moving now');
		await expect(tray).toContainText('1 permission request cancelled, requester left');
		await expect(tray).toContainText('2 reports moved');
	});

	test('a hand-over that needs attention says so and is sent again in one press (LVR-I4)', async ({
		page
	}) => {
		await signIn(page);
		const stuck = {
			...LEAVER,
			status: 'left' as const,
			handover: fakeUserHandover({
				status: 'needs_attention',
				requests_cancelled: 0,
				reports: { moved: 0, skipped: 0 },
				work: [{ kind: 'leads', chosen: 'manager', assigned: 4, left: 0 }]
			})
		};
		const running = {
			...stuck,
			handover: { ...stuck.handover, status: 'running' as const }
		};
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [stuck], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/users/${LEAVER.membership_id}`, status: 200, body: stuck },
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: LEAVER.membership_id },
				status: 200,
				body: { users: [], has_more: false }
			},
			{
				method: 'POST',
				path: `/api/v1/users/${LEAVER.membership_id}/handover-retries`,
				status: 200,
				body: running
			},
			...memberReads(LEAVER.membership_id)
		]);
		await page.goto('/settings/users?status=left');
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		const tray = page.getByTestId('handover-tray');
		await expect(tray.getByTestId('handover-row-tasks')).toContainText('Did not finish');
		await tray.getByTestId('handover-retry').click();
		await expect(tray.getByTestId('handover-row-tasks')).toContainText('Moving now');
		await expect(tray.getByTestId('handover-retry')).toHaveCount(0);
		const posts = (await listMockCalls()).filter((c) => c.path.endsWith('/handover-retries'));
		expect(posts).toHaveLength(1);
	});
});
