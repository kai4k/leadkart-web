/**
 * Shared by every live spec (tests/live): credentials, the one sign-in, the per-run id, and the fixture that
 * collects what the browser saw. See playwright.live.config.ts for how the suite runs.
 */
import { expect, test as base, type Page, type Response } from '@playwright/test';
import { resolve } from 'node:path';

/** Where global setup keeps the bootstrap Super Admin's cookies (gitignored). */
export const SUPERADMIN_STATE = resolve(import.meta.dirname, '.auth', 'superadmin.json');

/** The bootstrap Super Admin. Never locked, deactivated or given another password by this suite. */
export function liveCredentials(): { email: string; password: string } {
	const email = process.env.LK_LIVE_EMAIL;
	const password = process.env.LK_LIVE_PASSWORD;
	if (!email || !password) throw new Error('LK_LIVE_EMAIL and LK_LIVE_PASSWORD must be set.');
	return { email, password };
}

/** `yyyymmddHHMMss` of now (UTC). */
function stamp(): string {
	return new Date().toISOString().replace(/\D/g, '').slice(0, 14);
}

/**
 * The id of this run, `live-<yyyymmddHHMMss>`: one value for the whole run (global setup puts it in the
 * environment the workers inherit), so every record of one run shares it and an owner can find them.
 */
export function runId(): string {
	process.env.LK_LIVE_RUN_ID ??= `live-${stamp()}`;
	return process.env.LK_LIVE_RUN_ID;
}

/** A record name of this run: `live-<yyyymmddHHMMss>-<what>`. */
export const liveName = (what: string): string => `${runId()}-${what}`;

/** An email for a suite-created user. Unique per run and per `what`; the domain Go's dev data uses. */
export const liveEmail = (what: string): string => `${liveName(what)}@leadkart.local`;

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

/** What a page saw while a test ran. */
export interface Diagnostics {
	consoleErrors: string[];
	pageErrors: string[];
	/** `METHOD /path -> status` of every /api/ answer with status >= 400, split by class. */
	api4xx: string[];
	api5xx: string[];
}

/**
 * Fails the test when anything unexpected was seen: a page error, a console error, a 5xx. 4xx answers are
 * reported (returned) per route and only fail when `allow4xx` does not list them (`'GET /api/v1/orders'`).
 * Chrome logs every failed network request as a console error; those are the same facts as `api4xx`/`api5xx`,
 * so they are not counted twice.
 */
export function expectClean(d: Diagnostics, opts: { allow4xx?: readonly string[] } = {}): void {
	const allowed = opts.allow4xx ?? [];
	const unexpected4xx = d.api4xx.filter((r) => !allowed.some((a) => r.includes(a)));
	const consoleErrors = d.consoleErrors.filter((m) => !/Failed to load resource/i.test(m));
	expect({ pageErrors: d.pageErrors, consoleErrors, api5xx: d.api5xx, unexpected4xx }).toEqual({
		pageErrors: [],
		consoleErrors: [],
		api5xx: [],
		unexpected4xx: []
	});
}

export const test = base.extend<{ diag: Diagnostics }>({
	diag: [
		async ({ page }, use) => {
			const d: Diagnostics = { consoleErrors: [], pageErrors: [], api4xx: [], api5xx: [] };
			page.on('console', (m) => {
				if (m.type() === 'error') d.consoleErrors.push(m.text());
			});
			page.on('pageerror', (e) => d.pageErrors.push(e.message));
			page.on('response', (r: Response) => {
				const url = new URL(r.url());
				if (!url.pathname.startsWith('/api/') || r.status() < 400) return;
				const line = `${r.request().method()} ${url.pathname} -> ${r.status()}`;
				(r.status() >= 500 ? d.api5xx : d.api4xx).push(line);
			});
			await use(d);
		},
		{ auto: true }
	]
});

export { expect };
