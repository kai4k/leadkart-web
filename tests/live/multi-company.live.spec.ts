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
	chooseCompany,
	COMPANY,
	enterCompany,
	exitCompany,
	hydrated,
	refusedSignIn,
	signedOut,
	switchOffIfActive,
	switchOffMember
} from './flows.ts';
import { SECOND_COMPANY } from './company.ts';

/**
 * One person in two companies (ADR 0079), on the real Go: Acme Pharma and Bravo Pharma. The same email is added to both
 * (the second answer says the person already signs in elsewhere), signs in once and chooses a company, switches company
 * from the session, and is switched off and activated in one company while the other stays as it was. LeadKart staff
 * (the file's own person) work inside each company. Members are only ever switched off, never deleted. Serial.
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

test('one person in two companies chooses one after sign-in', async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	await enterCompany(page, COMPANY);
	const first = await addMember(page, { ...traveller, password: LIVE_USER_PASSWORD });
	expect(first.personExisted, 'a new person gets the typed password').toBe(false);
	await addMember(page, { ...newcomer, password: LIVE_USER_PASSWORD });
	await intoCompany(page, SECOND_COMPANY);
	const second = await addMember(page, { ...traveller, password: LIVE_USER_PASSWORD });
	expect(second.personExisted, 'the same email in a second company is the same person').toBe(true);
	await addMember(page, { ...newcomer, password: LIVE_USER_PASSWORD });
	expectClean(diag);

	// the temporary password signs in, and Go asks which company
	own = await signedOut(browser, baseURL!);
	const traveller1 = await ownPage();
	await signIn(traveller1, traveller.email, LIVE_USER_PASSWORD);
	await traveller1.waitForURL(/\/choose-company/);
	await hydrated(traveller1);
	await expect(traveller1.getByRole('button', { name: COMPANY })).toBeVisible();
	await expect(traveller1.getByRole('button', { name: SECOND_COMPANY })).toBeVisible();
	await chooseCompany(traveller1, SECOND_COMPANY);

	// the password was set by an admin: the app makes them choose their own (which ends that session), then they sign in again
	await traveller1.waitForURL(/\/must-change-password/);
	await hydrated(traveller1);
	await traveller1.getByLabel(/current password/i).fill(LIVE_USER_PASSWORD);
	await traveller1
		.getByLabel(/new password/i)
		.first()
		.fill(LIVE_USER_CHOSEN_PASSWORD);
	await traveller1.getByLabel(/confirm/i).fill(LIVE_USER_CHOSEN_PASSWORD);
	await traveller1.getByRole('button', { name: /set password & continue/i }).click();
	await traveller1.waitForURL(/\/signin/);
	await signIn(traveller1, traveller.email, LIVE_USER_CHOSEN_PASSWORD);
	await chooseCompany(traveller1, SECOND_COMPANY);
	await traveller1.waitForURL(/\/home$/);
	await hydrated(traveller1);
	await expectCompany(traveller1, SECOND_COMPANY);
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

test('activated in one company while active in the other keeps the existing password', async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	await intoCompany(page, SECOND_COMPANY);
	const passwords = await activateInactive(page, [traveller.email]);
	expect(
		passwords.get(traveller.email),
		'active in Acme: they keep the sign-in they have'
	).toBeNull();
	expectClean(diag);

	// the password they chose signs in; both companies are offered again
	const outside = await signedOut(browser, baseURL!);
	try {
		const again = await outside.newPage();
		await signIn(again, traveller.email, LIVE_USER_CHOSEN_PASSWORD);
		await again.waitForURL(/\/choose-company/);
		await hydrated(again);
		await expect(again.getByRole('button', { name: new RegExp(`^${COMPANY}`) })).toBeVisible();
		await expect(
			again.getByRole('button', { name: new RegExp(`^${SECOND_COMPANY}`) })
		).toBeVisible();
		// nobody else's password is refused: the temporary one they were once given is not theirs any more
		await refusedSignIn(await outside.newPage(), traveller.email, LIVE_USER_PASSWORD);
	} finally {
		await outside.close();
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
