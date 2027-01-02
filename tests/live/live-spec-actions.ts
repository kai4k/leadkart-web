/**
 * Shared by every live spec (tests/live): each file's sign-in as its own person (people.ts), the per-run id, and the
 * fixtures that collect what the browser saw and keep the saved session current. See playwright.live.config.ts for how
 * the suite runs.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, test as base, type Page, type Response } from '@playwright/test';
import { retryAfterOf, type Api } from './api.ts';
import { mfaSecretFor } from './enrolment.ts';
import { mintSession } from './mint.ts';
import { nextTotp } from './totp.ts';
import { fileCredentials } from './people.ts';
import { keepSession } from './session.ts';
import { sessionState } from './live-session-paths.ts';
import {
	classifyResponse,
	clientAddress,
	unexpected,
	type Allowed4xx,
	type Diagnostics
} from './diagnostics.ts';
import { trackRequests } from '../e2e/helpers/page-settled-waits';

/** Where each spec file's own person's cookies are kept, one file per spec file (gitignored). */
export { sessionState };

/** Who signs a spec file in: its own LeadKart staff person, or the Super Admin (people.ts `FILE_PERSON`). */
export { fileCredentials };

export { cleanup, liveEmail, liveName, livePhone, runId, sharedPrefix } from './diagnostics.ts';

/** The headers of a browser context of its own: a client address no other test (or person) shares. */
export const ownClient = (): { 'x-forwarded-for': string } => ({
	'x-forwarded-for': clientAddress()
});

/** The password the suite gives users it creates (meets Go's policy; never a real one). */
export const LIVE_USER_PASSWORD = 'Live!Suite-2026-Pw-9x';

/** The password those users choose when the app makes them change the initial one. */
export const LIVE_USER_CHOSEN_PASSWORD = 'Live!Suite-2026-New-7q';

const SIGN_IN_WAIT_MS = 20_000;

/**
 * Sign in through the real form, typing the second factor's code when it is asked for (answers whether it was).
 * Resolves when the browser has left /signin. The page is traced, so what is typed
 * lands in a failed test's trace: use it only for the form auth.live.spec.ts tests (its per-run staff person,
 * deactivated at teardown) and for the members the suite makes (the fixed suite passwords below). A spec file's own
 * session is minted instead (`ownSessionFor`).
 */
export async function signIn(page: Page, email: string, password: string): Promise<boolean> {
	await page.goto('/signin');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await page.getByRole('textbox', { name: /email/i }).fill(email);
	await page.getByRole('textbox', { name: /password/i }).fill(password);
	await page.getByRole('button', { name: /sign in/i }).click();
	// Bounded on purpose: a sign-in Go refuses (rate limit, lock) never leaves /signin, and a wait with no bound of
	// its own runs into the hook's or test's timeout, which closes the worker's browser under every later file.
	await page.waitForURL((url) => url.pathname !== '/signin', { timeout: SIGN_IN_WAIT_MS });
	const asked = new URL(page.url()).pathname === '/signin/verify';
	if (asked) {
		await page.getByRole('textbox', { name: /code/i }).fill(await nextTotp(mfaSecretFor(email)));
		await page.getByRole('button', { name: 'Verify', exact: true }).click();
	}
	await page.waitForURL((url) => !url.pathname.startsWith('/signin'), { timeout: SIGN_IN_WAIT_MS });
	return asked;
}

/**
 * Fails the test when anything unexpected was seen: a page error, a console error, a 5xx. 4xx answers fail unless
 * `allow4xx` names them EXACTLY (`'GET /api/v1/orders -> 404'`, or a method + whole-path pattern + status for a path
 * with an id in it). The rules are in `diagnostics.ts`, where they are unit-tested.
 */
export function expectClean(d: Diagnostics, opts: { allow4xx?: readonly Allowed4xx[] } = {}): void {
	expect(unexpected(d, opts.allow4xx)).toEqual({
		pageErrors: [],
		consoleErrors: [],
		api5xx: [],
		unexpected4xx: []
	});
}

export const test = base.extend<{ diag: Diagnostics; savedSession: void }>({
	context: async ({ context }, use) => {
		trackRequests(context);
		await use(context);
	},
	// every test's browser is its own client for Go's per-address rate limit
	// oxlint-disable-next-line no-empty-pattern -- Playwright reads the fixtures a function uses from its first parameter
	extraHTTPHeaders: async ({}, use) => {
		await use(ownClient());
	},
	// A test that starts from a saved session hands its cookies back when it ends: a refresh rotated the token, and the
	// next context of the file must start from the newest one, not present the old copy (see session.ts).
	savedSession: [
		async ({ context, storageState }, use) => {
			await use();
			await keepSession(context, storageState);
		},
		{ auto: true }
	],
	diag: [
		async ({ page }, use) => {
			await use(watchPage(page));
		},
		{ auto: true }
	]
});

/**
 * What `page` shows from now on: its page errors, console errors and every `/api/` answer of 400 or more. The `diag`
 * fixture watches the test's own page; a page of another context (a company member's own browser) is watched the same
 * way.
 */
export function watchPage(page: Page): Diagnostics {
	const d: Diagnostics = { consoleErrors: [], pageErrors: [], api4xx: [], api5xx: [] };
	page.on('console', (m) => {
		if (m.type() === 'error') d.consoleErrors.push(m.text());
	});
	page.on('pageerror', (e) => d.pageErrors.push(e.message));
	page.on('response', (r: Response) => {
		const seen = classifyResponse(r.request().method(), new URL(r.url()).pathname, r.status());
		if (seen) (seen.kind === '5xx' ? d.api5xx : d.api4xx).push(seen.line);
	});
	return d;
}

/**
 * The spec file's own person (people.ts) signs in ONCE at the start of the file, and the cookies are saved for the
 * file's own contexts (`sessionState`). The session is MINTED outside Playwright (mint.ts: a plain HTTP sign-in at
 * the app's own form action), never typed into a page: a traced page keeps what was typed, and the person here may be
 * the Super Admin. Each file is its own person, so each has its own allowance under Go's per-member rate limit. Files
 * share nothing: a refresh rotates the refresh token, and a second context holding an older copy would be read as
 * reuse, which revokes the whole family. Global teardown signs the last saved session out. Call it before the file's
 * own `beforeAll`, which may already need the session.
 */
export function ownSessionFor(specFile: string): void {
	// oxlint-disable-next-line no-empty-pattern -- Playwright reads the fixtures a hook uses from its first parameter
	test.beforeAll(async ({}, testInfo) => {
		await mintOwnSession(specFile, testInfo.project.use.baseURL!);
	});
}

/**
 * Sign the spec file's own person in (mint.ts) and save the session for the file's contexts. One device at a time (Go
 * ADR 0068 D15): a sign-in ends the person's other session, so a file whose test signs its own person in on another
 * "device" (a fresh context, auth.live.spec.ts) mints its saved session again before it uses it.
 */
export async function mintOwnSession(specFile: string, baseURL: string): Promise<void> {
	const state = sessionState(specFile);
	const session = await mintSession(baseURL, fileCredentials(specFile), ownClient());
	mkdirSync(dirname(state), { recursive: true });
	writeFileSync(state, JSON.stringify(session));
}

/** The next second-factor code of the running spec file's own person (throws for one the run did not enrol). */
export const nextOwnCode = (): Promise<string> =>
	nextTotp(mfaSecretFor(fileCredentials(test.info().file).email));

/** A spec file whose tests all start signed in as its own person: its own sign-in, and its tests start from it. */
export function signedInAsOwnPerson(specFile: string): void {
	ownSessionFor(specFile);
	test.use({ storageState: sessionState(specFile) });
}

export { expect };

/**
 * The signed-in session's calls to the app's API (the `/api/...` routes), for a cleanup that must not depend on the
 * page: the double-submit CSRF header from the session's cookie, and the tenant-context fingerprint the page showed (the hidden
 * `scope_context` field of any form, read while the page was healthy). Answers are data: a 4xx is returned, not thrown.
 * `headers` go with every call of this client (a bulk import chunk's `X-Command-Id`, which the BFF forwards on a POST to
 * a `/bulk` path only).
 */
export function liveApi(
	page: Page,
	fingerprint: string,
	headers: Readonly<Record<string, string>> = {}
): Api {
	return async (method, path, body) => {
		const csrf = (await page.context().cookies()).find((c) => c.name === 'lk_csrf')?.value ?? '';
		const response = await page.request.fetch(path, {
			method,
			headers: { ...headers, 'x-csrf-token': csrf, 'x-lk-scope-context': fingerprint },
			...(body === undefined ? {} : { data: body })
		});
		const retryAfter = retryAfterOf(response.headers()['retry-after']);
		return {
			status: response.status(),
			...(retryAfter === undefined ? {} : { retryAfterSeconds: retryAfter }),
			body: await response.json().catch(() => null)
		};
	};
}
