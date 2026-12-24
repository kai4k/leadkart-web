import { expect, test, type Page } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { expectOpenRecordStays, SCREEN_SAMPLES, SHORT_SCREENS } from './helpers/screens';
import {
	TEAM_PERMISSIONS as PERMISSIONS,
	teamMember as member,
	teamMemberId as U,
	teamWithMeera
} from './helpers/team-fixtures';

/**
 * Team (/settings/users): one AppFrame of the members list and the member beside it. Every fixture is a Go
 * contract answer (the mock refuses one Go could not send); what the web asks Go for is read back from the call log.
 *
 *   List:    Go's keyset page, the status counts on the chips, the filters in the URL and on the request
 *   Member:  opens beside the list; roles, manager, reports and history; a member outside the scope is not found
 *   Fit:     no scroll of the screen from 1280 x 768 up; below, every control reachable
 */

async function open(page: Page, path: string) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Team: the list', () => {
	test('reads Go’s page, shows the counts and opens a member in the same frame', async ({
		page
	}) => {
		await registerMocks(teamWithMeera([member(0), member(1), member(2)]));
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
});

test.describe('Team: fit', () => {
	/** 30 members with Meera open, on a screen of the given size */
	async function openMeera(page: Page, screen: { width: number; height: number }) {
		await registerMocks(teamWithMeera(Array.from({ length: 30 }, (_, i) => member(i))));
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
		await registerMocks(teamWithMeera([member(0), member(1)]));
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
		await registerMocks(teamWithMeera([member(0), member(1)]));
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
