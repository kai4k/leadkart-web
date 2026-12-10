import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { expectOpenRecordStays, SCREEN_SAMPLES, SHORT_SCREENS } from './helpers/screens';
import { fakeUserDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { memberReads, NO_LEAVER_REPORTS } from './helpers/member-reads';

/**
 * Team (/settings/users): one AppFrame of the members list and the member beside it. Every fixture is a Go
 * contract answer (the mock refuses one Go could not send); what the web asks Go for is read back from the call log.
 *
 *   List:    Go's keyset page, the status counts on the chips, the filters in the URL and on the request
 *   Member:  opens beside the list; roles, manager, reports and history; a member outside the scope is not found
 *   Fit:     no scroll of the screen from 1280 x 768 up; below, every control reachable
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const NAMES = [
	['Meera', 'Iyer'],
	['Ravi', 'Sharma'],
	['Kiran', 'Rao'],
	['Anjali', 'Gupta']
] as const;

const member = (n: number, over: Record<string, unknown> = {}) =>
	fakeUserDto({
		membership_id: U(n),
		person_id: U(50 + n),
		tenant_id: TEST_TENANT_ID,
		email: `member${n}@sunrisepharma.in`,
		first_name: NAMES[n % 4]![0],
		last_name: NAMES[n % 4]![1],
		designation: 'Medical Rep',
		department: 'Sales',
		...over
	});

const PERMISSIONS = [
	'tenant.admin',
	'identity.users.view',
	'identity.users.update',
	'identity.roles.view'
];
const COUNTS = { active: 3, inactive: 0, left: 1 };

async function open(page: Page, path: string) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

const base = [
	{ method: 'GET' as const, path: '/api/v1/roles', status: 200, body: { roles: [] } },
	NO_LEAVER_REPORTS
];

test.describe('Team: the list', () => {
	test('reads Go’s page, shows the counts and opens a member in the same frame', async ({
		page
	}) => {
		const meera = member(0);
		await registerMocks([
			...base,
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [meera, member(1), member(2)], has_more: false, status_counts: COUNTS }
			},
			{ method: 'GET', path: `/api/v1/users/${U(0)}`, status: 200, body: meera },
			...memberReads(U(0)),
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: U(0) },
				status: 200,
				body: { users: [], has_more: false }
			}
		]);
		await open(page, '/settings/users');
		await expect(page.getByRole('button', { name: /Meera Iyer/ })).toBeVisible();
		// the status chips are one radio group
		await expect(page.getByRole('radio', { name: /Active 3/ })).toBeVisible();
		await page.getByRole('button', { name: /Meera Iyer/ }).click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		// the member is page state: the address bar never carries a member id (CLAUDE.md rule 10)
		expect(new URL(page.url()).pathname).toBe('/settings/users');
		expect(page.url()).not.toContain(U(0));
		// the list stays on screen beside the member
		await expect(page.getByRole('button', { name: /Ravi Sharma/ })).toBeVisible();
	});

	test('the filters are Go’s own parameters', async ({ page }) => {
		await registerMocks([
			...base,
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [member(1)], has_more: false, status_counts: COUNTS }
			}
		]);
		await open(page, `/settings/users?status=left&line=none&role=${U(90)}`);
		await expect(page.getByRole('button', { name: /Ravi Sharma/ })).toBeVisible();
		// the list's own read (beside it, the "Manager left" flags read `manager=left` in no fixed order)
		const asked = (await listMockCalls()).filter(
			(c) => c.path === '/api/v1/users' && c.query.includes('role=')
		);
		const query = new URLSearchParams(asked.at(-1)!.query);
		expect(query.get('status')).toBe('left');
		expect(query.get('manager')).toBe('none');
		expect(query.get('role')).toBe(U(90));
	});

	test('a member the caller may not see is the not-found state', async ({ page }) => {
		await registerMocks([
			...base,
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [member(9)], has_more: false, status_counts: COUNTS }
			},
			{
				method: 'GET',
				path: `/api/v1/users/${U(9)}`,
				status: 404,
				body: { error: 'user_not_found', message: 'raw' }
			}
		]);
		await open(page, '/settings/users');
		await page.getByRole('button', { name: /Ravi Sharma/ }).click();
		await expect(page.getByText(/no longer available to you/i)).toBeVisible();
	});
});

test.describe('Team: fit', () => {
	/** 30 members with Meera open, on a screen of the given size */
	async function openMeera(page: Page, screen: { width: number; height: number }) {
		const meera = member(0);
		await registerMocks([
			...base,
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: {
					users: Array.from({ length: 30 }, (_, i) => member(i)),
					has_more: false,
					status_counts: COUNTS
				}
			},
			{ method: 'GET', path: `/api/v1/users/${U(0)}`, status: 200, body: meera },
			...memberReads(U(0)),
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: U(0) },
				status: 200,
				body: { users: [], has_more: false }
			}
		]);
		await page.setViewportSize({ width: screen.width, height: screen.height });
		await open(page, '/settings/users');
		await page
			.getByRole('button', { name: /Meera Iyer/ })
			.first()
			.click();
	}

	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await openMeera(page, screen);
			await screen.expectScreen(page, page.getByTestId('member-detail'));
		});
	}

	test(`${SHORT_SCREENS[0].name}: the open member stays in sight while the list scrolls to its end`, async ({
		page
	}) => {
		await openMeera(page, SHORT_SCREENS[0]);
		await expectOpenRecordStays(page, page.getByTestId('member-detail'));
	});
});

test.describe('Team: the open member is a history entry (RW3-I1)', () => {
	test('on a phone, Back closes the member sheet and stays on the list; Forward opens it again', async ({
		page
	}) => {
		const meera = member(0);
		await registerMocks([
			...base,
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [meera, member(1)], has_more: false, status_counts: COUNTS }
			},
			{ method: 'GET', path: `/api/v1/users/${U(0)}`, status: 200, body: meera },
			...memberReads(U(0)),
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: U(0) },
				status: 200,
				body: { users: [], has_more: false }
			}
		]);
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, '/settings/users');
		await page
			.getByRole('button', { name: /Meera Iyer/ })
			.first()
			.click();
		const sheet = page.getByRole('dialog', { name: 'Member' });
		await expect(sheet.getByTestId('member-detail')).toBeVisible();
		expect(page.url()).not.toContain(U(0));

		await page.goBack();
		await expect(sheet).toHaveCount(0);
		expect(new URL(page.url()).pathname).toBe('/settings/users');

		await page.goForward();
		await expect(
			page.getByRole('dialog', { name: 'Member' }).getByTestId('member-detail')
		).toBeVisible();
	});
});

test.describe('Team: closing a record keeps the filter chosen meanwhile (FA-I1)', () => {
	test('a status chosen while a member is open stays when the sheet closes', async ({ page }) => {
		const meera = member(0);
		await registerMocks([
			...base,
			{
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [meera, member(1)], has_more: false, status_counts: COUNTS }
			},
			{ method: 'GET', path: `/api/v1/users/${U(0)}`, status: 200, body: meera },
			...memberReads(U(0)),
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: U(0) },
				status: 200,
				body: { users: [], has_more: false }
			}
		]);
		await page.setViewportSize({ width: 1280, height: 800 });
		await open(page, '/settings/users');
		await page
			.getByRole('button', { name: /Meera Iyer/ })
			.first()
			.click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		// the filter changes under the open record: the record stays
		await page.getByRole('radio', { name: /Left/ }).click();
		await expect(page).toHaveURL(/status=left/);
		await expect(page.getByTestId('member-detail')).toBeVisible();
		// narrow to one pane: the record is a sheet over the list; Escape closes it
		await page.setViewportSize({ width: 500, height: 800 });
		const sheet = page.getByRole('dialog', { name: 'Member' });
		await expect(sheet).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(sheet).toHaveCount(0);
		await expect(page).toHaveURL(/status=left/);
	});
});
