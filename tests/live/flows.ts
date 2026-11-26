/**
 * The UI flows more than one live spec drives (enter a company, create a role, add a member, assign a role).
 * Each one is the same sequence of clicks a person makes; none calls the API. Records are named by the caller
 * with `liveName` (helpers.ts) and only ever deactivated, never deleted.
 */
import {
	expect,
	type Browser,
	type BrowserContext,
	type Locator,
	type Page
} from '@playwright/test';
import { keepSession, ownClient, signIn, superAdminState, test } from './helpers.ts';

/** The company the suite acts in: it is not LeadKart's own `platform` tenant, whose settings the suite never touches. */
export const COMPANY = 'Acme Pharma';

export const hydrated = (page: Page): Promise<void> =>
	expect(page.locator('html[data-hydrated="true"]')).toBeAttached();

export const dockNav = (page: Page): Locator => page.getByRole('navigation', { name: 'Apps' });

/** The names of the dock's apps, in dock order. */
export async function dockApps(page: Page): Promise<string[]> {
	await expect(dockNav(page).locator('a[data-app]').first()).toBeVisible();
	return dockNav(page)
		.locator('a[data-app]')
		.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.app ?? ''));
}

/**
 * Run `fn` on a page of its own that is signed in as the Super Admin and inside the suite's company, for setup and
 * cleanup that belong to no single test (`beforeAll` / `afterAll`).
 */
export async function asSuperAdminInCompany(
	browser: Browser,
	baseURL: string,
	fn: (page: Page) => Promise<void>
): Promise<void> {
	// the sign-in of the spec file that is running: no two files start from the same refresh token
	const state = superAdminState(test.info().file);
	const context = await browser.newContext({
		baseURL,
		storageState: state,
		extraHTTPHeaders: ownClient()
	});
	try {
		const page = await context.newPage();
		await enterCompany(page);
		await fn(page);
	} finally {
		// the work may have refreshed the token: the file's next context starts from the newest one
		await keepSession(context, state);
		await context.close();
	}
}

/** A context with no cookies at all: someone who has not signed in. */
export function signedOut(browser: Browser, baseURL: string): Promise<BrowserContext> {
	return browser.newContext({
		baseURL,
		storageState: { cookies: [], origins: [] },
		extraHTTPHeaders: ownClient()
	});
}

/**
 * Companies, pick `name`, give the reason Go requires for a foreign company (ADR 0076 P3: 400
 * `tenant_scope_reason_required` without it): the BFF signs it into the scope cookie, sends it as
 * X-Tenant-Scope-Reason, and lands on the scope's profile.
 */
export async function enterCompany(page: Page, name = COMPANY): Promise<void> {
	await page.goto('/operator/tenants');
	await hydrated(page);
	await page.getByRole('button', { name, exact: true }).click();
	const reason = page.getByRole('dialog', { name: /^Enter / });
	await reason.getByLabel(/^Reason/).selectOption({ label: 'Customer support request' });
	await reason.getByLabel(/^Details/).fill('live suite');
	await reason.getByRole('button', { name: 'Enter company' }).click();
	await page.waitForURL(/\/operator\/scope\/profile$/);
	await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

export async function exitCompany(page: Page): Promise<void> {
	await page.getByRole('button', { name: 'Exit context' }).click();
	await page.waitForURL(/\/operator\/tenants$/);
}

/** Inside a company: Create role, then the name and level. Resolves on the new role's page. */
export async function createRole(page: Page, name: string, level: number): Promise<string> {
	await page.goto('/operator/scope/roles');
	await hydrated(page);
	await page.getByRole('link', { name: 'Create role' }).click();
	await page.waitForURL(/\/settings\/roles\/new$/);
	await hydrated(page);
	await page.getByRole('textbox', { name: /role name/i }).fill(name);
	await page.getByRole('spinbutton', { name: /hierarchy level/i }).fill(String(level));
	await page.getByRole('button', { name: 'Create role' }).click();
	await page.waitForURL(/\/roles\/[0-9a-f-]{36}$/);
	// inside a company the page's h1 is the company; the role's own name is a lower heading
	await expect(page.getByRole('heading', { name })).toBeVisible();
	return page.url().split('/').pop()!;
}

/**
 * The company's role list pages client-side (10 a page, no search): walk the pages and return the role's link,
 * or null when no page lists it.
 */
export async function findRoleLink(page: Page, name: string): Promise<Locator | null> {
	await page.goto('/operator/scope/roles');
	await hydrated(page);
	await expect(page.getByRole('heading', { level: 1, name: COMPANY })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Company Owner' })).toBeVisible();
	// the pager is drawn from the whole list: wait for the list's last call before reading it
	await page.waitForLoadState('networkidle');
	for (let current = 1; ; current++) {
		const link = page.getByRole('link', { name, exact: true });
		if ((await link.count()) > 0) return link;
		const next = page.getByRole('button', { name: 'Next page' });
		if (!(await next.isEnabled())) return null;
		await next.click();
		await expect(
			page.locator(`button[aria-label="Page ${current + 1}"][aria-current="page"]`)
		).toBeVisible();
	}
}

/** On a role's page: replace its permission set and save. */
export async function setRolePermissions(page: Page, permissions: string[]): Promise<void> {
	for (const name of permissions) {
		await page.getByRole('checkbox', { name, exact: true }).check();
	}
	await page.getByRole('button', { name: 'Save permissions' }).click();
	await expect(page.getByText('Saved.')).toBeVisible();
}

/** Inside a company: Members, Add member, fill the form. Resolves when the new member's row is listed. */
export async function addMember(
	page: Page,
	m: { email: string; first: string; last: string; password: string }
): Promise<void> {
	await page.goto('/operator/scope/members');
	await hydrated(page);
	await page.getByRole('button', { name: 'Add member' }).click();
	const sheet = page.getByRole('dialog');
	await sheet.getByRole('textbox', { name: 'Email' }).fill(m.email);
	await sheet.getByRole('textbox', { name: 'First name' }).fill(m.first);
	await sheet.getByRole('textbox', { name: 'Last name' }).fill(m.last);
	await sheet.getByLabel('Initial password').fill(m.password);
	await sheet.getByRole('button', { name: 'Create user' }).click();
	await expect(sheet.getByText('Member added.')).toBeVisible();
	await sheet.getByRole('button', { name: 'Done' }).click();
	await expect(sheet).toBeHidden();
}

/** The person's row in the company's Members list (the list is open on return). */
export async function memberRow(page: Page, email: string): Promise<Locator> {
	await page.goto('/operator/scope/members');
	await hydrated(page);
	const row = page.getByRole('row').filter({ hasText: email });
	await expect(row).toBeVisible();
	return row;
}

/** Row menu of the member: `Manage roles`, then Assign/Revoke of `role`. Returns the open roles sheet. */
export async function changeMemberRole(
	page: Page,
	email: string,
	role: string,
	action: 'Assign' | 'Revoke'
): Promise<Locator> {
	const person = await memberRow(page, email);
	await person.getByRole('button', { name: /^Actions for / }).click();
	await page.getByRole('menuitem', { name: 'Manage roles' }).click();
	const sheet = page.getByRole('dialog');
	const row = sheet.getByRole('listitem').filter({ has: page.getByText(role, { exact: true }) });
	await row.getByRole('button', { name: action }).click();
	return sheet;
}

/** The roles sheet of a member, opened from their row (nothing changed). */
export async function openMemberRoles(page: Page, email: string): Promise<Locator> {
	const person = await memberRow(page, email);
	await person.getByRole('button', { name: /^Actions for / }).click();
	await page.getByRole('menuitem', { name: 'Manage roles' }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet.getByRole('heading', { name: /^Roles for / })).toBeVisible();
	return sheet;
}

/** Inside a company: Delete (which is Deactivate in Go) the role the suite made. Typed confirmation, as on screen. */
export async function deactivateRole(page: Page, name: string): Promise<void> {
	const link = await findRoleLink(page, name);
	if (!link) throw new Error(`role not listed: ${name}`);
	await page
		.getByRole('row')
		.filter({ has: link })
		.getByRole('button', { name: /^Actions for/ })
		.click();
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	const dialog = page.getByRole('alertdialog');
	await dialog.getByRole('textbox').fill(name);
	await dialog.getByRole('button', { name: 'Delete role' }).click();
}

/** Inside a company: deactivate the suite's member (never deleted). */
export async function deactivateMember(page: Page, email: string): Promise<void> {
	const person = await memberRow(page, email);
	await person.getByRole('button', { name: /^Actions for / }).click();
	await page.getByRole('menuitem', { name: 'Deactivate' }).click();
	const dialog = page.getByRole('alertdialog');
	await dialog.getByRole('textbox').fill('live suite cleanup');
	await dialog.getByRole('button', { name: 'Deactivate' }).click();
	await expect(dialog).toBeHidden();
}

/**
 * First sign-in of a member the suite created: Go flags the initial password, so the app sends them to set a
 * new one, which ends the session ("Your password was changed"); they then sign in with it.
 * Resolves signed in, on the page the app chose.
 */
export async function firstSignIn(
	page: Page,
	email: string,
	initial: string,
	chosen: string
): Promise<void> {
	await signIn(page, email, initial);
	await page.waitForURL(/\/must-change-password/);
	await hydrated(page);
	await page.getByLabel(/current password/i).fill(initial);
	await page
		.getByLabel(/new password/i)
		.first()
		.fill(chosen);
	await page.getByLabel(/confirm/i).fill(chosen);
	await page.getByRole('button', { name: /set password & continue/i }).click();
	await page.waitForURL(/\/signin/);
	await signIn(page, email, chosen);
}
