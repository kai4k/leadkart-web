import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeUserDto } from './helpers/fake-jwt';
import { NO_LEAVER_REPORTS } from './helpers/member-reads';
import { animationsEnded } from './helpers/settle';
import { fake } from '../support/fake/playwright';
import { ActivatedUserDto, ActivateUsersResponse } from '../../src/lib/api/generated/openapi-zod';

/**
 * Team: activating switched-off members in bulk (ADR 0079). The Inactive filter offers "Activate members"; the sheet
 * activates the ticked rows or every switched-off member, calling Go until nothing remains; the result shows each
 * temporary password once, with a download, and forgets them when it closes. The mock stands for Go; what the web
 * sends is read back from the call log.
 */

const PERMISSIONS = [
	'tenant.admin',
	'identity.users.view',
	'identity.users.update',
	'identity.users.reactivate',
	'identity.roles.view'
];
const U = (n: number) => `00000000-0000-4000-8000-0000000b${String(n).padStart(4, '0')}`;
const ASHA = fakeUserDto({
	membership_id: U(1),
	first_name: 'Asha',
	last_name: 'Verma',
	status: 'inactive'
});
const RAVI = fakeUserDto({
	membership_id: U(2),
	first_name: 'Ravi',
	last_name: 'Nair',
	status: 'inactive'
});
const KARAN = fakeUserDto({
	membership_id: U(3),
	first_name: 'Karan',
	last_name: 'Thakur',
	status: 'inactive'
});
const ASHA_PASSWORD = 'Tmp-Asha-7Q2x-9k';
const RAVI_PASSWORD = 'Tmp-Ravi-3Hw8-5m';

const activated = {
	asha: fake(ActivatedUserDto, {
		membership_id: U(1),
		name: 'Asha Verma',
		email: 'asha@sunrisepharma.in',
		temporary_password: ASHA_PASSWORD
	}),
	// a person Active in another company too gets this company's own login (a login is (company, email))
	ravi: fake(ActivatedUserDto, {
		membership_id: U(2),
		name: 'Ravi Nair',
		email: 'ravi@sunrisepharma.in',
		temporary_password: RAVI_PASSWORD
	})
};
const answer = (over: Record<string, unknown>) => ({
	method: 'POST' as const,
	path: '/api/v1/users/activations',
	status: 200,
	headers: { 'cache-control': 'no-store' },
	body: fake(ActivateUsersResponse, {
		activated: [],
		skipped: [],
		remaining: 0,
		not_allowed: 0,
		...over
	})
});

async function openInactive(page: Page) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
	await registerMocks([
		{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
		NO_LEAVER_REPORTS,
		{
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: {
				users: [ASHA, RAVI, KARAN],
				has_more: false,
				status_counts: { active: 4, inactive: 3, left: 0 }
			}
		}
	]);
	await page.goto('/settings/users?status=inactive');
	await page.waitForSelector('html[data-hydrated="true"]');
}

async function openSheet(page: Page) {
	await page.getByRole('button', { name: 'Activate members' }).click();
	const sheet = page.getByRole('dialog', { name: 'Activate members' });
	await expect(sheet.getByRole('row', { name: /Asha Verma/ })).toBeVisible();
	return sheet;
}

const activationPosts = async () =>
	(await listMockCalls())
		.filter((c) => c.method === 'POST' && c.path === '/api/v1/users/activations')
		.map((c) => JSON.parse(c.body));

test.describe('Team: activate switched-off members', () => {
	test.describe.configure({ mode: 'parallel' });

	test('Inactive filter offers Activate members; selected activates the ticked rows and shows each password once', async ({
		page
	}) => {
		await openInactive(page);
		await registerMocks([answer({ activated: [activated.asha, activated.ravi] })]);
		const sheet = await openSheet(page);
		await sheet.getByRole('checkbox', { name: 'Select Asha Verma' }).check();
		await sheet.getByRole('checkbox', { name: 'Select Ravi Nair' }).check();
		await sheet.getByRole('button', { name: 'Activate selected (2)' }).click();

		const result = page.getByRole('dialog', { name: '2 members activated' });
		await expect(result).toBeVisible();
		await expect(sheet).toBeHidden();
		await expect(result).toContainText('You will not see these passwords again.');
		await expect(result.getByTestId('temporary-password')).toHaveText([
			ASHA_PASSWORD,
			RAVI_PASSWORD
		]);
		expect(await activationPosts()).toEqual([
			{ membership_ids: [U(1), U(2)], all_inactive: false }
		]);
	});

	test('Activate all keeps calling until nothing remains', async ({ page }) => {
		await openInactive(page);
		// the first call leaves one behind, the second takes it
		await registerMocks([
			answer({ activated: [activated.ravi], remaining: 0 }),
			{ ...answer({ activated: [activated.asha], remaining: 1 }), times: 1 }
		]);
		const sheet = await openSheet(page);
		await sheet.getByRole('button', { name: 'Activate all (3)' }).click();

		const result = page.getByRole('dialog', { name: '2 members activated' });
		await expect(result).toBeVisible();
		await expect(result.getByTestId('temporary-password')).toHaveText([
			ASHA_PASSWORD,
			RAVI_PASSWORD
		]);
		expect(await activationPosts()).toEqual([
			{ membership_ids: null, all_inactive: true },
			{ membership_ids: null, all_inactive: true }
		]);
	});

	test('Download list saves a CSV', async ({ page }) => {
		await openInactive(page);
		await registerMocks([answer({ activated: [activated.asha, activated.ravi] })]);
		const sheet = await openSheet(page);
		await sheet.getByRole('button', { name: 'Activate all (3)' }).click();
		const result = page.getByRole('dialog', { name: '2 members activated' });

		const [download] = await Promise.all([
			page.waitForEvent('download'),
			result.getByRole('button', { name: 'Download list' }).click()
		]);
		// the browser clock runs from FAKE_NOW (2026-11-24, India)
		expect(download.suggestedFilename()).toBe('leadkart-activated-members-2026-11-24.csv');
		const path = await download.path();
		const lines = readFileSync(path, 'utf8').split('\r\n');
		await download.delete();
		expect(lines[0]).toBe('﻿Name,Email,Temporary password');
		expect(lines[1]).toBe(`Asha Verma,asha@sunrisepharma.in,${ASHA_PASSWORD}`);
	});

	test('closing the dialog forgets the passwords', async ({ page }) => {
		await openInactive(page);
		await registerMocks([answer({ activated: [activated.asha] })]);
		const sheet = await openSheet(page);
		await sheet.getByRole('checkbox', { name: 'Select Asha Verma' }).check();
		await sheet.getByRole('button', { name: 'Activate selected (1)' }).click();
		const result = page.getByRole('dialog', { name: '1 member activated' });
		await expect(result.getByTestId('temporary-password')).toHaveText([ASHA_PASSWORD]);
		await result.getByRole('button', { name: 'Done' }).click();
		await expect(result).toBeHidden();

		await openSheet(page);
		await expect(page.getByTestId('temporary-password')).toHaveCount(0);
		await expect(page.locator('body')).not.toContainText(ASHA_PASSWORD);
	});

	// review M-1: the sheet that opened the result closed before it, so bits-ui has nothing to return focus to
	test('closing the result puts focus back on Activate members, never the body', async ({
		page
	}) => {
		await openInactive(page);
		await registerMocks([answer({ activated: [activated.asha] })]);
		const sheet = await openSheet(page);
		await sheet.getByRole('checkbox', { name: 'Select Asha Verma' }).check();
		await sheet.getByRole('button', { name: 'Activate selected (1)' }).click();
		const result = page.getByRole('dialog', { name: '1 member activated' });
		await result.getByRole('button', { name: 'Done' }).click();
		await expect(result).toBeHidden();
		await expect(page.getByRole('button', { name: 'Activate members' })).toBeFocused();
	});

	test('the result dialog has no serious or critical accessibility violations', async ({
		page
	}) => {
		await openInactive(page);
		await registerMocks([answer({ activated: [activated.asha, activated.ravi] })]);
		const sheet = await openSheet(page);
		await sheet.getByRole('button', { name: 'Activate all (3)' }).click();
		await expect(page.getByRole('dialog', { name: '2 members activated' })).toBeVisible();
		// axe reads colours as painted: a dialog still fading in measures washed out (heavy run 2026-12-12, WebKit: 3.03 and
		// 2.2 for tokens that meet 4.5)
		await animationsEnded(page);
		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
			.include('[data-slot="dialog-content"]')
			.analyze();
		const blocking = results.violations.filter(
			(v) => v.impact === 'critical' || v.impact === 'serious'
		);
		expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
	});
});
