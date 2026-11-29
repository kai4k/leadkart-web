/**
 * Shared by every live spec (tests/live): credentials, each file's sign-in, the per-run id, and the fixtures that
 * collect what the browser saw and keep the saved session current. See playwright.live.config.ts for how the suite runs.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import {
	expect,
	test as base,
	type BrowserContext,
	type Page,
	type Response
} from '@playwright/test';
import type { Api } from './restore.ts';
import { inOwnContext, keepLatestState } from './session.ts';
import { superAdminState } from './state.ts';
import {
	classifyResponse,
	cleanup,
	clientAddress,
	unexpected,
	type Allowed4xx,
	type Diagnostics
} from './diagnostics.ts';

/** Where the bootstrap Super Admin's cookies are kept, one file per spec file (gitignored). */
export { superAdminState };

/** The bootstrap Super Admin. Never locked, deactivated or given another password by this suite. */
export function liveCredentials(): { email: string; password: string } {
	const email = process.env.LK_LIVE_EMAIL;
	const password = process.env.LK_LIVE_PASSWORD;
	if (!email || !password) throw new Error('LK_LIVE_EMAIL and LK_LIVE_PASSWORD must be set.');
	return { email, password };
}

export { cleanup, liveEmail, liveName, runId } from './diagnostics.ts';

/** The headers of a browser context of its own: a client address no other test (or person) shares. */
export const ownClient = (): { 'x-forwarded-for': string } => ({
	'x-forwarded-for': clientAddress()
});

/** The password the suite gives users it creates (meets Go's policy; never a real one). */
export const LIVE_USER_PASSWORD = 'Live!Suite-2026-Pw-9x';

/** The password those users choose when the app makes them change the initial one. */
export const LIVE_USER_CHOSEN_PASSWORD = 'Live!Suite-2026-New-7q';

const SIGN_IN_WAIT_MS = 20_000;

/** Sign in through the real form. Resolves when the browser has left /signin. */
export async function signIn(page: Page, email: string, password: string): Promise<void> {
	await page.goto('/signin');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await page.getByRole('textbox', { name: /email/i }).fill(email);
	await page.getByRole('textbox', { name: /password/i }).fill(password);
	await page.getByRole('button', { name: /sign in/i }).click();
	// Bounded on purpose: a sign-in Go refuses (rate limit, lock) never leaves /signin, and a wait with no bound of
	// its own runs into the hook's or test's timeout, which closes the worker's browser under every later file.
	await page.waitForURL((url) => !url.pathname.startsWith('/signin'), { timeout: SIGN_IN_WAIT_MS });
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

/**
 * Hand a context's cookies back to the saved session it started from (a refresh rotated the token: the next context
 * of the file must not present the old one). Best effort: a failure is reported and never fails the test.
 */
const keepSession = (context: BrowserContext, state: unknown): Promise<void> =>
	cleanup('the saved Super Admin session (the next context may start from an old token)', () =>
		keepLatestState(context, state)
	);

export const test = base.extend<{ diag: Diagnostics; savedSession: void }>({
	// every test's browser is its own client for Go's per-address rate limit
	// eslint-disable-next-line no-empty-pattern -- Playwright reads the fixtures a function uses from its first parameter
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
			const d: Diagnostics = { consoleErrors: [], pageErrors: [], api4xx: [], api5xx: [] };
			page.on('console', (m) => {
				if (m.type() === 'error') d.consoleErrors.push(m.text());
			});
			page.on('pageerror', (e) => d.pageErrors.push(e.message));
			page.on('response', (r: Response) => {
				const seen = classifyResponse(r.request().method(), new URL(r.url()).pathname, r.status());
				if (seen) (seen.kind === '5xx' ? d.api5xx : d.api4xx).push(seen.line);
			});
			await use(d);
		},
		{ auto: true }
	]
});

/**
 * The Super Admin signs in ONCE at the start of this spec file, through the real form, and the cookies are saved for
 * the file's own contexts (`superAdminState`). Files share nothing: a refresh rotates the refresh token, and a second
 * context holding an older copy would be read as reuse, which revokes the whole family. Global teardown signs the last
 * saved session out. Call it before the file's own `beforeAll`, which may already need the session.
 */
export function superAdminSessionFor(specFile: string): void {
	const state = superAdminState(specFile);
	test.beforeAll(async ({ browser }, testInfo) => {
		await inOwnContext(
			browser,
			{
				baseURL: testInfo.project.use.baseURL,
				// the file's `test.use({ storageState })` names the file this very hook creates: start empty, not from it
				storageState: { cookies: [], origins: [] },
				extraHTTPHeaders: ownClient()
			},
			async (context) => {
				const { email, password } = liveCredentials();
				await signIn(await context.newPage(), email, password);
				mkdirSync(dirname(state), { recursive: true });
				await context.storageState({ path: state });
			}
		);
	});
}

/** A spec file whose tests all start signed in as the Super Admin: its own sign-in, and its tests start from it. */
export function signedInAsSuperAdmin(specFile: string): void {
	superAdminSessionFor(specFile);
	test.use({ storageState: superAdminState(specFile) });
}

export { expect };

/**
 * The signed-in session's calls to the app's API (the `/api/...` routes), for a cleanup that must not depend on the
 * page: the double-submit CSRF header from the session's cookie, and the tenant-context fingerprint the page showed (the hidden
 * `scope_context` field of any form, read while the page was healthy). Answers are data: a 4xx is returned, not thrown.
 */
export function liveApi(page: Page, fingerprint: string): Api {
	return async (method, path, body) => {
		const csrf = (await page.context().cookies()).find((c) => c.name === 'lk_csrf')?.value ?? '';
		const response = await page.request.fetch(path, {
			method,
			headers: { 'x-csrf-token': csrf, 'x-lk-scope-context': fingerprint },
			...(body === undefined ? {} : { data: body })
		});
		const retryAfter = Number(response.headers()['retry-after']);
		return {
			status: response.status(),
			...(Number.isFinite(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
			body: await response.json().catch(() => null)
		};
	};
}
