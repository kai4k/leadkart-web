import { createHash } from 'node:crypto';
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
} from './live-spec-actions.ts';
import { hasSecondFactor, recoveryCodeFor } from './enrolment.ts';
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
	// where Go requires a second factor of staff (CI), the password alone lands on /signin/verify
	expect(await signIn(page, email, password)).toBe(hasSecondFactor(email));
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
	// a stack without a captcha key issues no challenge (Go ADR 0093)
	expectClean(diag, { allow4xx: ['GET /api/auth/login-challenge -> 404'] });
});

// Go ADR 0093. A stack without a captcha key issues no challenge (404) and the test skips. With a key and the
// captcha not `required`, Go ignores the field: this then proves the solving and the sending, not Go's check.
// Before switching it on, run this against a stack set to `required` and see that it did not skip.
test('signs in with a real challenge of Go solved in the page', async ({ page, request, diag }) => {
	const offered = (await request.get('/api/auth/login-challenge')).status();
	expect([200, 404]).toContain(offered);
	test.skip(offered === 404, 'this stack issues no captcha challenge');
	const { email, password } = fileCredentials(import.meta.filename);
	const posted = page.waitForRequest(
		(r) => r.method() === 'POST' && new URL(r.url()).pathname === '/signin'
	);
	await signIn(page, email, password);
	const field = new URLSearchParams((await posted).postData() ?? '').get('captcha');
	expect(JSON.parse(Buffer.from(field ?? '', 'base64').toString())).toMatchObject({
		challenge: { parameters: expect.anything(), signature: expect.any(String) },
		solution: { counter: expect.any(Number), derivedKey: expect.any(String) }
	});
	expectClean(diag);
});

// the first test signs in with a TOTP; this is the other way past the second step
test('a recovery code passes the second step of a sign-in', async ({ page, diag }) => {
	const { email, password } = fileCredentials(import.meta.filename);
	test.skip(!hasSecondFactor(email), 'Go asks this person for no second factor');
	await page.goto('/signin');
	await hydrated(page);
	await submitSignIn(page, email, password);
	await page.waitForURL(/\/signin\/verify$/);
	await page.getByRole('button', { name: /recovery code/i }).click();
	await page.getByRole('textbox', { name: /code/i }).fill(recoveryCodeFor(email));
	await page.getByRole('button', { name: 'Verify', exact: true }).click();
	await page.waitForURL(/\/home$/);
	// a stack without a captcha key issues no challenge (Go ADR 0093)
	expectClean(diag, { allow4xx: ['GET /api/auth/login-challenge -> 404'] });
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
	// a stack without a captcha key issues no challenge (Go ADR 0093)
	expectClean(diag, { allow4xx: ['GET /api/auth/login-challenge -> 404'] });
});

test('too many wrong passwords lock the member, and say so', async ({ page, diag }) => {
	await page.goto('/signin');
	await hydrated(page);
	const locked = page.getByText(
		/Too many wrong passwords for this address from this browser\. Try again in/
	);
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

/**
 * The known browser against the real Go (gap audit F7, BFF_API_CHANGES 5ap): a person who signed in once from this
 * browser is not locked out by a stranger's ten wrong passwords; the stranger's browser is. Written for the real Go's
 * live lane; it has not been run against one yet.
 *
 * The person is a dedicated one the setup never re-passwords: Go trusts a browser only when the sign-in proves a
 * password settled for 15 minutes, and every person this suite makes has just had theirs set (people.ts), the file's
 * person and the Super Admin included (the Super Admin is never locked by this suite). So the flow runs for a person
 * the Go bootstrap seed made long enough before the run, given as LK_LIVE_SETTLED_EMAIL and LK_LIVE_SETTLED_PASSWORD;
 * without them it is skipped. It never touches the file's own person or the victim member: the lock it causes ends by
 * itself (the stranger's browser only) and no cleanup needs a sign-in, so the file's afterAll is unaffected, and a
 * rerun inside the lock window skips itself (its fresh browser is a stranger too).
 *
 * Step 1: the owner signs in once (the browser is now known, cookie `lk_device_<h>`).
 * Step 2: a stranger (another browser, another address) sends 10 wrong passwords for the same email: locked.
 * Step 3: the owner's browser signs in with the right password (not locked) and the cookie rides on the step-up
 *   (the BFF's own route): the person has no second factor, so Go's exact answer is 403 mfa_not_offered, never the 423 a
 *   header-less call gets while the stranger's lock stands.
 *
 * Not here (MFA web lane, PL-WebB): "a second step without the cookie answers 401 mfa_challenge_expired" needs an
 * MFA-enrolled seeded person and a real cookie-bound challenge, and a step-up success needs that person's TOTP.
 */
const settled = {
	email: process.env.LK_LIVE_SETTLED_EMAIL,
	password: process.env.LK_LIVE_SETTLED_PASSWORD
};

test('the owner’s browser stays known while a stranger is locked', async ({
	browser,
	baseURL,
	page,
	context
}) => {
	test.skip(
		!settled.email || !settled.password,
		'needs LK_LIVE_SETTLED_EMAIL and LK_LIVE_SETTLED_PASSWORD: a person seeded by Go whose password is older than 15 minutes (none exists in the suite)'
	);
	const email = settled.email!;
	const password = settled.password!;
	const deviceCookie = `lk_device_${createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 16)}`;
	test.setTimeout(180_000);

	// 1. the owner signs in once: the BFF keeps Go's device_token httpOnly, per email
	await page.goto('/signin');
	await hydrated(page);
	const first = await submitSignIn(page, email, password);
	test.skip(
		first === 423,
		'a previous run’s stranger lock is still running: this fresh browser is a stranger too'
	);
	expect([200, 303]).toContain(first);
	await page.waitForURL(/\/home$/);
	await hydrated(page);
	const kept = (await context.cookies()).find((c) => c.name === deviceCookie);
	expect(kept?.httpOnly).toBe(true);
	await page.getByRole('button', { name: 'User menu' }).click();
	await page.getByRole('menuitem', { name: /sign out/i }).click();
	await page.waitForURL(/\/signin/);
	expect((await context.cookies()).find((c) => c.name === deviceCookie)?.value).toBe(kept?.value);

	// 2. a stranger's browser, another address: ten wrong passwords lock it
	await inOwnContext(
		browser,
		{ baseURL, storageState: { cookies: [], origins: [] }, extraHTTPHeaders: ownClient() },
		async (stranger) => {
			const p = await stranger.newPage();
			await p.goto('/signin');
			await hydrated(p);
			let status = 0;
			for (let i = 0; i < MAX_FAILED_LOGINS + 2 && status !== 423; i++)
				status = await submitWrongPassword(p, email);
			expect(status).toBe(423);
			await expect(p.getByRole('alert')).toContainText(
				'Too many wrong passwords for this address from this browser'
			);
		}
	);

	// 3. the owner's browser, same email, right password: not locked, and its cookie rides on the step-up
	await page.goto('/signin');
	await hydrated(page);
	expect([200, 303]).toContain(await submitSignIn(page, email, password));
	await page.waitForURL(/\/home$/);
	await hydrated(page);
	const csrf = (await context.cookies()).find((c) => c.name === 'lk_csrf')?.value ?? '';
	const stepUp = await page.request.post('/api/auth/step-up', {
		headers: { 'x-csrf-token': csrf },
		data: { code: '000000' }
	});
	expect(stepUp.status()).toBe(403);
	expect(((await stepUp.json()) as { error?: string }).error).toBe('mfa_not_offered');
});
