import type { Page } from '@playwright/test';
import { expectCookiesGone } from '../e2e/helpers/cookies.ts';
import {
	LIVE_USER_PASSWORD,
	cleanup,
	expect,
	expectClean,
	fileCredentials,
	liveEmail,
	mintOwnSession,
	ownClient,
	ownSessionFor,
	sessionState,
	signIn,
	test
} from './helpers.ts';
import { addMember, asOwnPersonInCompany, switchOffMember, hydrated } from './flows.ts';
import { inOwnContext } from './session.ts';

/**
 * Sign-in, sign-out and the wrong-password paths against the real Go. The file's own person (a LeadKart staff member
 * who may add and switch off a company's members, people.ts) only ever signs in with its right password here; every
 * wrong password goes to a member the suite created in Acme Pharma (and switches off at the end).
 */
const victim = { email: liveEmail('lockout'), first: 'Live', last: 'Lockout' };

// Go: MaxFailedLogins = 10 consecutive failures in a 15 minute window lock the person for 15 minutes
// (leadkart-go internal/identity/domain/person/person.go).
const MAX_FAILED_LOGINS = 10;

test.describe.configure({ mode: 'serial' });
test.use({ storageState: { cookies: [], origins: [] } });
// the tests start signed out; the file's own sign-in is for its beforeAll and afterAll (its person makes the member)
ownSessionFor(import.meta.filename);

test.beforeAll(async ({ browser, baseURL }) => {
	await asOwnPersonInCompany(browser, baseURL!, (page) =>
		addMember(page, { ...victim, password: LIVE_USER_PASSWORD }).then(() => undefined)
	);
});

test.afterAll(async ({ browser, baseURL }) => {
	// One device at a time (Go ADR 0068 D15): the first test signs this file's person in through the form, a sign-in
	// on another device, which ended the saved session. The cleanup signs in again first.
	await mintOwnSession(import.meta.filename, baseURL!);
	await asOwnPersonInCompany(browser, baseURL!, (page) =>
		cleanup(`member ${victim.email}`, () => switchOffMember(page, victim.email))
	);
});

/** Fill the form and send it; resolves with the status the sign-in form action answered (401 wrong, 423 locked). */
async function submitSignIn(page: Page, email: string, password: string): Promise<number> {
	await page.getByRole('textbox', { name: /email/i }).fill(email);
	await page.getByRole('textbox', { name: /password/i }).fill(password);
	// One Promise.all: a click that fails must not leave the response wait to reject on its own, unhandled, when the
	// page closes ("Target page, context or browser has been closed"), which Playwright blames on whatever runs next.
	const [response] = await Promise.all([
		page.waitForResponse(
			(r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/signin',
			{ timeout: 20_000 }
		),
		page.getByRole('button', { name: /sign in/i }).click()
	]);
	return response.status();
}
const submitWrongPassword = (page: Page, email: string) =>
	submitSignIn(page, email, 'Definitely-Not-The-Password-1!');

test('sign in, sign out: the cookies go and a protected route sends you back to sign-in', async ({
	browser,
	baseURL,
	page,
	context,
	diag
}) => {
	// a sign-in of its own (a session apart from the file's saved one), ended by the sign-out below. The ONE place a
	// file person's password is typed into a page, because the form is what this test is about: the trace of a failure
	// keeps it, so the person is the file's staff person (a per-run password, switched off at teardown), never the Super
	// Admin (tests/unit/live/mint.test.ts pins both)
	const { email, password } = fileCredentials(import.meta.filename);
	await signIn(page, email, password);
	await page.waitForURL(/\/home$/);
	await hydrated(page);
	expect((await context.cookies()).map((c) => c.name)).toEqual(
		expect.arrayContaining(['lk_access', 'lk_refresh', 'lk_csrf'])
	);

	// One device at a time (Go ADR 0068 D15): this sign-in, a device of its own, ended the file's saved session (the
	// other device). That device's next request lands on sign-in, which says why.
	await inOwnContext(
		browser,
		{ baseURL, storageState: sessionState(import.meta.filename), extraHTTPHeaders: ownClient() },
		async (other) => {
			const before = await other.newPage();
			await before.goto('/home');
			await before.waitForURL(/\/signin/);
			await expect(
				before.getByText('You were signed out because you signed in on another device.')
			).toBeVisible();
		}
	);
	// this device is untouched
	await page.reload();
	await expect(page).toHaveURL(/\/home$/);

	await page.getByRole('button', { name: 'User menu' }).click();
	await page.getByRole('menuitem', { name: /sign out/i }).click();
	await page.waitForURL(/\/signin/);
	await expectCookiesGone(context, ['lk_access', 'lk_refresh', 'lk_csrf']);

	await page.goto('/home');
	await page.waitForURL(/\/signin/);
	await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
	expectClean(diag);
});

// Account recovery has no email (Go ADR 0078): a locked-out person asks their company admin. The admin's side (Change
// email, Reset password) is offered in a company's own Team app; this file's person works in a foreign company's
// operator scope, where those buttons are hidden by design, so that flow is covered by the e2e mock and Go's tests.
test('sign-in tells a person who forgot their password to ask their admin, with no reset link', async ({
	page
}) => {
	await page.goto('/signin');
	await expect(page.getByText('Ask your company admin to reset your password.')).toBeVisible();
	await expect(page.getByRole('link', { name: /forgot/i })).toHaveCount(0);
});

test('a wrong password shows the inline error and no server error', async ({ page, diag }) => {
	await page.goto('/signin');
	await hydrated(page);
	expect(await submitWrongPassword(page, victim.email)).toBe(401);
	await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
	await expect(page).toHaveURL(/\/signin/);
	// the 401 is Go's answer to the sign-in form action (a page request, not an /api one), not a failure
	expectClean(diag);
});

test('too many wrong passwords lock the member, and say so', async ({ page, diag }) => {
	await page.goto('/signin');
	await hydrated(page);
	const locked = page.getByText(/Account locked after too many failed attempts\. Try again in/);
	const wrong = page.getByText('Email or password is incorrect.');
	// the attempt above already counted as the first failure (it ran in this same run, same member)
	let attempts = 1;
	for (; attempts <= MAX_FAILED_LOGINS + 2; attempts++) {
		const status = await submitWrongPassword(page, victim.email);
		if (status === 423) break;
		expect(status).toBe(401);
		await expect(wrong).toBeVisible();
		await expect(page.getByRole('button', { name: /sign in/i })).toBeEnabled();
	}
	await expect(locked).toBeVisible();
	test.info().annotations.push({ type: 'locked-after-attempts', description: String(attempts) });
	// Go gives no remaining-tries count: the form says "incorrect" until the lock, then the lock line with its wait
	// (one wrong password was already counted by the test before this one)
	expect(attempts + 1).toBeLessThanOrEqual(MAX_FAILED_LOGINS);
	await expect(locked).toContainText(/\d+ seconds?/);
	// while the wait runs the form cannot be sent again
	await expect(page.getByRole('button', { name: /sign in/i })).toBeDisabled();

	// a reload frees the button, but Go still refuses the RIGHT password until the lock ends: 423 again, no session
	await page.reload();
	await hydrated(page);
	expect(await submitSignIn(page, victim.email, LIVE_USER_PASSWORD)).toBe(423);
	await expect(locked).toBeVisible();
	await expect(page).toHaveURL(/\/signin/);
	expectClean(diag);
});
