import { createHash } from 'node:crypto';
import type { Page } from '@playwright/test';
import { currentFingerprint, SCOPE_CONTEXT_HEADER } from '../e2e/helpers/scope-fingerprint.ts';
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
 * browser is not locked out by a stranger's ten wrong passwords; the stranger's browser is. Written to run on the
 * real Go in CI's live lane; it has not been run against one yet.
 *
 * Precondition (Go's rule, not the web's): the file's person has a SETTLED password, one proved at a sign-in at least
 * 15 minutes after it was set (not a temporary or admin-typed one). `LIVE_PASSWORD_SETTLE_MS` is how long the first
 * sign-in waits for that when the suite has just made the person (CI sets it; a long-lived person needs none).
 *
 * Step 1: the owner signs in once (the browser is now known, cookie `lk_device_<h>`).
 * Step 2: a stranger (another browser, another address) sends 10 wrong passwords for the same email: locked.
 * Step 3: the owner's browser signs in with the right password (not locked) and steps up through the proxy.
 * Step 4: a second step without the browser's cookie answers 401 mfa_challenge_expired (sign in again).
 */

const ownerEmail = fileCredentials(import.meta.filename).email;
const DEVICE_COOKIE = `lk_device_${createHash('sha256').update(ownerEmail.trim().toLowerCase()).digest('hex').slice(0, 16)}`;
const SETTLE_MS = Number(process.env.LIVE_PASSWORD_SETTLE_MS ?? 0);
const GO = process.env.LIVE_GO_API_URL ?? 'http://localhost:8080';

test('the owner’s browser stays known while a stranger is locked', async ({
	browser,
	baseURL,
	page,
	context
}) => {
	test.setTimeout(SETTLE_MS + 180_000);
	const { email, password } = fileCredentials(import.meta.filename);
	if (SETTLE_MS > 0) await page.waitForTimeout(SETTLE_MS);

	// 1. the owner signs in once: the BFF keeps Go's device_token httpOnly, per email
	await signIn(page, email, password);
	await hydrated(page);
	const kept = (await context.cookies()).find((c) => c.name === DEVICE_COOKIE);
	expect(kept?.httpOnly).toBe(true);
	await page.getByRole('button', { name: 'User menu' }).click();
	await page.getByRole('menuitem', { name: /sign out/i }).click();
	await page.waitForURL(/\/signin/);
	expect((await context.cookies()).find((c) => c.name === DEVICE_COOKIE)?.value).toBe(kept?.value);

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

	// 3. the owner's browser, same email, right password: not locked, and the cookie steps up through the proxy
	await signIn(page, email, password);
	await hydrated(page);
	const csrf = (await context.cookies()).find((c) => c.name === 'lk_csrf')?.value ?? '';
	const stepUp = await page.request.post('/api/v1/auth/step-up', {
		headers: { 'x-csrf-token': csrf, [SCOPE_CONTEXT_HEADER]: await currentFingerprint(context) },
		data: { code: '000000' }
	});
	// Go answers it (a person with no second factor gets its own refusal); the BFF neither 404s it nor 5xxs
	expect(stepUp.status()).toBeLessThan(500);
	expect(stepUp.status()).not.toBe(404);
});

test('a second step without the browser’s cookie answers 401 mfa_challenge_expired', async () => {
	// Go itself: the BFF never lets a browser reach /auth/login/mfa. A challenge bound to a known browser answers the
	// same without its X-Device-Token; a malformed token is the form this check can mint without an enrolled person.
	const answer = await fetch(`${GO}/api/v1/auth/login/mfa`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ mfa_token: 'not-a-challenge', code: '000000' })
	});
	expect(answer.status).toBe(401);
	expect(((await answer.json()) as { error?: string }).error).toBe('mfa_challenge_expired');
});
