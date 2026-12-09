import type { BrowserContext, Page } from '@playwright/test';
import {
	LIVE_USER_CHOSEN_PASSWORD,
	LIVE_USER_PASSWORD,
	cleanup,
	expect,
	expectClean,
	liveEmail,
	signIn,
	signedInAsOwnPerson,
	test
} from './helpers.ts';
import {
	activateInactive,
	addMember,
	asOwnPersonInCompany,
	changeInitialPassword,
	chooseCompany,
	COMPANY,
	enterCompany,
	exitCompany,
	hydrated,
	signedOut,
	switchOffIfActive,
	switchOffMember
} from './flows.ts';
import { SECOND_COMPANY } from './company.ts';

/**
 * One person in two companies (ADR 0079 and its amendment of 2026-12-09: a login is (company, email)), on the real Go:
 * Acme Pharma and Bravo Pharma. The same email is added to both, each with its own login. A password signs in to the
 * companies it proves (a choice when it proves both), the session switches only between those, and switching off or
 * activating in one company leaves the other's login and session as they were. LeadKart staff (the file's own person)
 * work inside each company. Members are only ever switched off, never deleted. Serial.
 */
signedInAsOwnPerson(import.meta.filename);
test.describe.configure({ mode: 'serial' });

const traveller = { email: liveEmail('traveller'), first: 'Live', last: 'Traveller' };
const newcomer = { email: liveEmail('newcomer'), first: 'Live', last: 'Newcomer' };

/** The staff person's page: out of the company it is in (when it is in one) and into `name`. */
async function intoCompany(page: Page, name: string): Promise<void> {
	await page.goto('/operator/tenants');
	await hydrated(page);
	if (await page.getByRole('button', { name: 'Exit context' }).isVisible()) await exitCompany(page);
	await enterCompany(page, name);
}

/** The traveller's own browser, kept from the first test to the last: where they are signed in. */
let own: BrowserContext | undefined;
const ownPage = async (): Promise<Page> => own!.newPage();

/** Home names the company the session is in, beside the date ("Monday, 7 December 2026 · Acme Pharma"). */
async function expectCompany(page: Page, name: string): Promise<void> {
	await page.goto('/home');
	await hydrated(page);
	await expect(page.getByText(`· ${name}`)).toBeVisible();
}

test('one person in two companies: a password signs in to the companies it proves', async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	// each company sets its own login; the same temporary password typed in both proves both
	await enterCompany(page, COMPANY);
	await addMember(page, { ...traveller, password: LIVE_USER_PASSWORD });
	await addMember(page, { ...newcomer, password: LIVE_USER_PASSWORD });
	await intoCompany(page, SECOND_COMPANY);
	await addMember(page, { ...traveller, password: LIVE_USER_PASSWORD });
	await addMember(page, { ...newcomer, password: LIVE_USER_PASSWORD });
	expectClean(diag);

	// the temporary password proves both: Go asks which company
	own = await signedOut(browser, baseURL!);
	const traveller1 = await ownPage();
	await signIn(traveller1, traveller.email, LIVE_USER_PASSWORD);
	await traveller1.waitForURL(/\/choose-company/);
	await hydrated(traveller1);
	await expect(traveller1.getByRole('button', { name: COMPANY })).toBeVisible();
	await expect(traveller1.getByRole('button', { name: SECOND_COMPANY })).toBeVisible();
	await chooseCompany(traveller1, SECOND_COMPANY);

	// the change is Bravo's login only: the chosen password proves Bravo alone, so it signs straight in there and the
	// session has no other company to switch to
	await changeInitialPassword(
		traveller1,
		traveller.email,
		LIVE_USER_PASSWORD,
		LIVE_USER_CHOSEN_PASSWORD
	);
	await traveller1.waitForURL(/\/home$/);
	await hydrated(traveller1);
	await expectCompany(traveller1, SECOND_COMPANY);
	await traveller1.goto('/choose-company');
	await expect(traveller1).toHaveURL(/\/home$/);

	// Acme's login still holds the temporary password: it proves Acme alone and asks for its own change; once both
	// logins hold the chosen password, it proves both and Go asks again
	await own.clearCookies();
	const traveller2 = await ownPage();
	await signIn(traveller2, traveller.email, LIVE_USER_PASSWORD);
	await changeInitialPassword(
		traveller2,
		traveller.email,
		LIVE_USER_PASSWORD,
		LIVE_USER_CHOSEN_PASSWORD
	);
	await chooseCompany(traveller2, SECOND_COMPANY);
	await traveller2.waitForURL(/\/home$/);
	await hydrated(traveller2);
	await expectCompany(traveller2, SECOND_COMPANY);
});

test('Switch company opens the other company and keeps one session', async () => {
	const page = await ownPage();
	await page.goto('/home');
	await hydrated(page);
	const refreshBefore = (await own!.cookies()).filter((c) => c.name === 'lk_refresh');
	expect(refreshBefore).toHaveLength(1);

	await page.getByRole('button', { name: /user menu/i }).click();
	await page.getByRole('menuitem', { name: 'Switch company' }).click();
	await page.waitForURL(/\/choose-company/);
	await hydrated(page);
	// the company the session is in cannot be chosen again
	await expect(page.getByRole('button', { name: new RegExp(`^${SECOND_COMPANY}`) })).toBeDisabled();
	await chooseCompany(page, COMPANY);
	await page.waitForURL(/\/home$/);
	await hydrated(page);
	await expectCompany(page, COMPANY);

	// one session: still one refresh cookie, a new one, and a second tab of the same browser is signed in as well
	const refreshAfter = (await own!.cookies()).filter((c) => c.name === 'lk_refresh');
	expect(refreshAfter).toHaveLength(1);
	expect(refreshAfter[0]!.value).not.toBe(refreshBefore[0]!.value);
	const tab = await own!.newPage();
	await tab.goto('/home');
	await expect(tab).toHaveURL(/\/home$/);
	await expectCompany(tab, COMPANY);
});

test('switched off in one company, still signed in to the other', async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	// the traveller is in Acme; switched off in Bravo they are still signed in, and Acme still opens
	await intoCompany(page, SECOND_COMPANY);
	await switchOffMember(page, traveller.email, 'live suite: switch off in one company');
	const tab = await ownPage();
	await tab.goto('/home');
	await hydrated(tab);
	await expect(tab).toHaveURL(/\/home$/);
	await expectCompany(tab, COMPANY);
	// one company is left to them: nothing to switch to
	await tab.goto('/choose-company');
	await expect(tab).toHaveURL(/\/home$/);

	// the newcomer never signed in: switched off in Acme, the temporary password they were given still signs them in
	// to Bravo, their one active company (no choice to make), and must be changed there
	await intoCompany(page, COMPANY);
	await switchOffMember(page, newcomer.email, 'live suite: switch off in one company');
	const outside = await signedOut(browser, baseURL!);
	try {
		const fresh = await outside.newPage();
		await signIn(fresh, newcomer.email, LIVE_USER_PASSWORD);
		await fresh.waitForURL(/\/must-change-password/);
	} finally {
		await outside.close();
	}
	expectClean(diag);
});

test("activated in one company while active in the other gets that company's own password", async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	await intoCompany(page, SECOND_COMPANY);
	const passwords = await activateInactive(page, [traveller.email]);
	const temporary = passwords.get(traveller.email);
	expect(temporary, 'Bravo issues its own login, whatever Acme holds').toBeTruthy();
	expect(temporary).not.toBe(LIVE_USER_CHOSEN_PASSWORD);
	expectClean(diag);

	// Acme's session and login stay as they were
	const tab = await ownPage();
	await tab.goto('/home');
	await hydrated(tab);
	await expectCompany(tab, COMPANY);

	const outside = await signedOut(browser, baseURL!);
	try {
		// the chosen password now proves Acme alone: straight in, no choice
		const again = await outside.newPage();
		await signIn(again, traveller.email, LIVE_USER_CHOSEN_PASSWORD);
		await again.waitForURL(/\/home$/);
		await hydrated(again);
		await expectCompany(again, COMPANY);
	} finally {
		await outside.close();
	}
	// Bravo's temporary password proves Bravo alone, and must be changed there
	const fresh = await signedOut(browser, baseURL!);
	try {
		const bravo = await fresh.newPage();
		await signIn(bravo, traveller.email, temporary!);
		await bravo.waitForURL(/\/must-change-password/);
	} finally {
		await fresh.close();
	}
});

test.afterAll(async ({ browser, baseURL }) => {
	await own?.close().catch(() => undefined);
	// Nothing is ever deleted: whoever the run left active, in either company, is switched off.
	await asOwnPersonInCompany(browser, baseURL!, async (page) => {
		for (const company of [COMPANY, SECOND_COMPANY]) {
			for (const m of [traveller, newcomer]) {
				await cleanup(`member ${m.email} in ${company}`, async () => {
					await intoCompany(page, company);
					await switchOffIfActive(page, m.email);
				});
			}
		}
	});
});
