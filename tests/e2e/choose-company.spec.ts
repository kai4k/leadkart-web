import { expect, test, type Page } from './helpers/test';
import { effectivePermissions, tierOfRank } from '../support/go-personas';
import { CompanyOptionDto, ErrorResponse } from '../../src/lib/api/generated/contract/auth.ts';
import { fake } from '../support/fake/playwright.ts';
import {
	ACME,
	BETA,
	CHOICE_TOKEN,
	companyChoiceRequired,
	companyList,
	parkCompanyChoice
} from './helpers/company-choice';
import { expectCookiesGone } from './helpers/cookies';
import { fakeCapabilitiesResponse, fakeLoginResponse } from './helpers/fake-jwt';
import { listMockCalls, registerMocks, resetMock, type MockFixture } from './helpers/mock';
import { mintScopeCookie } from './helpers/scope-cookie';
import { landOnHome, registerSessionMocks, signInAsTier } from './helpers/sign-in';
import { appOrigin } from './helpers/worker-ports';

/**
 * One person, one login, Active in several companies (ADR 0079, BFF_API_CHANGES 5m parts 2 and 3). After a right
 * password Go opens no session but answers 403 company_choice_required with an opaque, single-use token; the BFF parks
 * it in an httpOnly cookie and the person picks the company. "Switch company" is the same page with a session: the
 * switch's login answer replaces both session cookies and ends any operator scope. Needs `npm run build` first.
 */

const SESSION = { tier: 'tenant-admin' as const, membership_id: BETA.membership_id };

/** Another person's company (person A), whose choice is left parked in the browser. */
const GAMMA = fake(
	CompanyOptionDto,
	{ company_name: 'Gamma Chem' },
	{ seed: 'company-choice:gamma' }
);

/** The tenant admin `signInAsTier` described, with these companies told (the current one included). */
const capabilitiesWithCompanies = (companies: (typeof ACME)[]): MockFixture => ({
	method: 'GET',
	path: '/api/v1/auth/me/capabilities',
	status: 200,
	body: {
		...fakeCapabilitiesResponse({
			permissions: ['tenant.admin'],
			effective_permissions: effectivePermissions({
				permissions: ['tenant.admin'],
				isPlatform: false,
				isSuperUser: false
			}),
			rank: 5,
			tier: tierOfRank(5)
		}),
		companies
	}
});

async function signInWithPassword(page: Page) {
	await page.goto('/signin');
	await page.getByRole('textbox', { name: /email/i }).fill('test@example.com');
	await page.getByRole('textbox', { name: /password/i }).fill('Right.Password.1!');
	await page.getByRole('button', { name: /^sign in$/i }).click();
}

const callsTo = async (path: string) =>
	(await listMockCalls()).filter((c) => c.method === 'POST' && c.path === path);

test.describe('the company picker', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('two companies: sign in, choose, land on Home of the chosen one', async ({
		page,
		context
	}) => {
		await registerSessionMocks(page, SESSION);
		await registerMocks([
			companyChoiceRequired(),
			companyList(),
			{
				method: 'POST',
				path: '/api/v1/auth/login/company',
				status: 200,
				body: fakeLoginResponse({ membership_id: BETA.membership_id })
			}
		]);
		await signInWithPassword(page);
		await page.waitForURL(/\/choose-company$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Choose a company' })).toBeVisible();
		// the token is the server's: no script on the page can read it
		expect(await page.evaluate(() => document.cookie)).not.toContain('lk_company_choice');
		await expect(page.getByRole('button', { name: 'Acme Pharma' })).toBeEnabled();
		await page.getByRole('button', { name: 'Beta Labs' }).click();
		await landOnHome(page);
		const [choice] = await callsTo('/api/v1/auth/login/company');
		expect(JSON.parse(choice.body)).toEqual({
			company_choice_token: CHOICE_TOKEN,
			membership_id: BETA.membership_id
		});
		// used once: the browser holds a session now, no token
		await expectCookiesGone(context, ['lk_company_choice']);
	});

	test('without JavaScript the picker still signs in', async ({ browser }) => {
		const noJs = await browser.newContext({ javaScriptEnabled: false });
		try {
			const page = await noJs.newPage();
			await registerSessionMocks(page, SESSION);
			await registerMocks([
				companyChoiceRequired(),
				companyList(),
				{
					method: 'POST',
					path: '/api/v1/auth/login/company',
					status: 200,
					body: fakeLoginResponse({ membership_id: BETA.membership_id })
				}
			]);
			await page.goto('/signin', { waitUntil: 'domcontentloaded' });
			await page.getByRole('textbox', { name: /email/i }).fill('test@example.com');
			await page.getByRole('textbox', { name: /password/i }).fill('Right.Password.1!');
			await page.getByRole('button', { name: /^sign in$/i }).click();
			await page.waitForURL(/\/choose-company$/);
			await page.getByRole('button', { name: 'Beta Labs' }).click();
			await page.waitForURL(/\/home$/);
			const [choice] = await callsTo('/api/v1/auth/login/company');
			expect(JSON.parse(choice.body).membership_id).toBe(BETA.membership_id);
			await expectCookiesGone(noJs, ['lk_company_choice']);
		} finally {
			await noJs.close();
		}
	});

	test('Switch company from a session replaces the cookies and clears the operator scope', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		const before = (await context.cookies()).find((c) => c.name === 'lk_access')?.value;
		// the person works with two companies (capabilities `companies`, the current one included)
		await registerMocks([
			capabilitiesWithCompanies([ACME, BETA]),
			{
				method: 'POST',
				path: '/api/v1/auth/company-switches',
				status: 200,
				body: fakeLoginResponse({ membership_id: BETA.membership_id })
			}
		]);
		// leave Home first: a read of its still loading would be refused under the new scope cookie, and the app's
		// hard reset of /home would cancel the goto below
		await page.goto('about:blank');
		await context.addCookies([
			{
				name: 'lk_op_tenant',
				value: mintScopeCookie(
					{ id: BETA.tenant_id, slug: 'beta', display_name: 'Beta Labs' },
					600
				),
				url: appOrigin()
			}
		]);
		await page.goto('/choose-company');
		await expect(page.getByRole('heading', { level: 1, name: 'Choose a company' })).toBeVisible();
		await expect(page.getByText('Open another company. You stay signed in.')).toBeVisible();
		await expect(page.getByRole('button', { name: /Acme Pharma/ })).toBeDisabled();
		await page.getByRole('button', { name: 'Beta Labs' }).click();
		await landOnHome(page);

		const [sw] = await callsTo('/api/v1/auth/company-switches');
		expect(JSON.parse(sw.body)).toEqual({ membership_id: BETA.membership_id });
		// with the old session's Bearer, never under the operator scope
		expect(sw.authorization).toBe(`Bearer ${before}`);
		expect(sw['x-tenant-id']).toBeNull();
		await expect
			.poll(async () => (await context.cookies()).find((c) => c.name === 'lk_access')?.value)
			.not.toBe(before);
		await expectCookiesGone(context, ['lk_op_tenant']);
	});

	test('an expired choice says so on sign-in', async ({ page, context }) => {
		await parkCompanyChoice(context);
		// a refresh cookie left by an earlier session: the picker must not refresh it (a refused refresh would read
		// as "your session expired" and drop the choice)
		await context.addCookies([
			{ name: 'lk_refresh', value: 'stale-refresh-of-an-old-session', url: appOrigin() }
		]);
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/auth/login/companies',
				status: 401,
				body: fake(ErrorResponse, { status: 401, error: 'company_choice_expired' })
			}
		]);
		await page.goto('/choose-company');
		await page.waitForURL(/\/signin$/);
		await expect(page.getByText('Choosing a company took too long. Sign in again.')).toBeVisible();
		await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
		expect(await callsTo('/api/v1/auth/refresh')).toEqual([]);
		await expectCookiesGone(context, ['lk_company_choice']);
	});
});

test.describe('a parked choice never outlives its sign-in', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('"Use a different account" forgets it: a later visit cannot open that person', async ({
		page,
		context
	}) => {
		await parkCompanyChoice(context, [GAMMA]);
		await page.goto('/choose-company');
		await expect(page.getByRole('button', { name: 'Gamma Chem' })).toBeVisible();
		await page.getByRole('link', { name: 'Use a different account' }).click();
		await page.waitForURL(/\/signin$/);
		await expectCookiesGone(context, ['lk_company_choice']);
		// someone else at the same desk: no session and no choice, so the picker sends them to sign in
		await page.goto('/choose-company');
		await page.waitForURL(/\/signin$/);
		await expect(page.getByRole('button', { name: 'Gamma Chem' })).toHaveCount(0);
		expect(await callsTo('/api/v1/auth/login/companies')).toHaveLength(1);
	});

	test('after another person signs in, their Switch company lists only their companies', async ({
		page,
		context
	}) => {
		await parkCompanyChoice(context, [GAMMA]);
		await signInAsTier(page, { tier: 'tenant-admin' });
		await expectCookiesGone(context, ['lk_company_choice']);
		await registerMocks([capabilitiesWithCompanies([ACME, BETA])]);
		await page.goto('/choose-company');
		await expect(page.getByText('Open another company. You stay signed in.')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Beta Labs' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Gamma Chem' })).toHaveCount(0);
		expect(await callsTo('/api/v1/auth/login/companies')).toEqual([]);
	});

	test('the right password over a signed-in session ends that session before the choice', async ({
		page,
		context
	}) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMocks([companyChoiceRequired([GAMMA]), companyList([GAMMA])]);
		await signInWithPassword(page);
		await page.waitForURL(/\/choose-company$/);
		await expect(
			page.getByText('You work with more than one company on LeadKart. Choose the one to open.')
		).toBeVisible();
		await expectCookiesGone(context, ['lk_access', 'lk_refresh']);
	});
});

test.describe('Switch company in the user menu', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('two companies: the menu lists it and it opens the picker', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMocks([capabilitiesWithCompanies([ACME, BETA])]);
		await page.reload();
		await landOnHome(page);
		await page.getByRole('button', { name: /user menu/i }).click();
		await page.getByRole('menuitem', { name: 'Switch company' }).click();
		await page.waitForURL(/\/choose-company$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Choose a company' })).toBeVisible();
	});

	test('one company: the menu does not list it', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
		await registerMocks([capabilitiesWithCompanies([ACME])]);
		await page.reload();
		await landOnHome(page);
		await page.getByRole('button', { name: /user menu/i }).click();
		await expect(page.getByRole('menuitem', { name: 'Account & Security' })).toBeVisible();
		await expect(page.getByRole('menuitem', { name: 'Switch company' })).toHaveCount(0);
	});
});
