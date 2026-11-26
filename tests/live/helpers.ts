/**
 * Shared by every live spec (tests/live): credentials, the one sign-in, the per-run id, and the fixture that
 * collects what the browser saw. See playwright.live.config.ts for how the suite runs.
 */
import { expect, test as base, type Page, type Response } from '@playwright/test';
import { resolve } from 'node:path';
import {
	classifyResponse,
	clientAddress,
	unexpected,
	type Allowed4xx,
	type Diagnostics
} from './diagnostics.ts';

/** Where global setup keeps the bootstrap Super Admin's cookies (gitignored). */
export const SUPERADMIN_STATE = resolve(import.meta.dirname, '.auth', 'superadmin.json');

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

/** Sign in through the real form. Resolves when the browser has left /signin. */
export async function signIn(page: Page, email: string, password: string): Promise<void> {
	await page.goto('/signin');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await page.getByRole('textbox', { name: /email/i }).fill(email);
	await page.getByRole('textbox', { name: /password/i }).fill(password);
	await page.getByRole('button', { name: /sign in/i }).click();
	await page.waitForURL((url) => !url.pathname.startsWith('/signin'));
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

export const test = base.extend<{ diag: Diagnostics }>({
	// every test's browser is its own client for Go's per-address rate limit
	// eslint-disable-next-line no-empty-pattern -- Playwright reads the fixtures a function uses from its first parameter
	extraHTTPHeaders: async ({}, use) => {
		await use(ownClient());
	},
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

export { expect };
