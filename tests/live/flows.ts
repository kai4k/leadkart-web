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
import { COMPANY } from './company.ts';
import { ownClient, signIn, sessionState, test } from './helpers.ts';
import { inOwnContext } from './session.ts';

export { COMPANY };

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
 * Run `fn` on a page of its own that is signed in as the running spec file's own person (a LeadKart staff member,
 * people.ts) and inside the suite's company, for setup and cleanup that belong to no single test (`beforeAll` /
 * `afterAll`).
 */
export async function asOwnPersonInCompany(
	browser: Browser,
	baseURL: string,
	fn: (page: Page) => Promise<void>
): Promise<void> {
	// the sign-in of the spec file that is running: no two files start from the same refresh token
	const state = sessionState(test.info().file);
	// the work may have refreshed the token: `inOwnContext` hands the newest one back for the file's next context
	await inOwnContext(
		browser,
		{ baseURL, storageState: state, extraHTTPHeaders: ownClient() },
		async (context) => {
			const page = await context.newPage();
			await enterCompany(page);
			await fn(page);
		}
	);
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
	// the company is picked in the list (page state), then "Open company" is the one entry
	await page
		.getByTestId('companies-list')
		.getByRole('button')
		.filter({ has: page.locator('[data-part="title"]').filter({ hasText: exactText(name) }) })
		.click();
	await page.getByRole('button', { name: 'Open company' }).click();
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
 * The company's active role list is keyset-paged ("Load more"): read page after page and return the role's row
 * link (its title is exactly `name`), or null when no page lists it.
 */
export async function findRoleLink(page: Page, name: string): Promise<Locator | null> {
	await page.goto('/operator/scope/roles');
	await hydrated(page);
	// inside a company the page's h1 is the company; "Roles" is the heading of the list pane
	const list = page.getByTestId('roles-list');
	await expect(list.getByRole('heading', { name: 'Roles' })).toBeVisible();
	await expect(list.getByRole('link', { name: /Company Owner/ })).toBeVisible();
	// the next page is asked for by the list's last call: wait for it before reading
	await page.waitForLoadState('networkidle');
	const title = page.locator('[data-part="title"]').filter({ hasText: exactText(name) });
	for (;;) {
		const link = list.getByRole('link').filter({ has: title });
		if ((await link.count()) > 0) return link;
		const more = list.getByRole('button', { name: 'Load more' });
		if (!(await more.isVisible())) return null;
		await more.click();
		await page.waitForLoadState('networkidle');
	}
}

/** A regular expression that matches `text` and nothing else (a name with regex characters stays literal). */
const exactText = (text: string): RegExp =>
	new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);

/** On a role's page: replace its permission set and save. */
export async function setRolePermissions(page: Page, permissions: string[]): Promise<void> {
	await page.getByRole('tab', { name: 'Permissions' }).click();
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

/**
 * Open the person in the company's Members list: their row (listed by email, the line a member without a designation
 * shows) is clicked and the member opens beside the list as page state, not at a URL of their own.
 */
export async function openMember(page: Page, email: string): Promise<Locator> {
	await page.goto('/operator/scope/members');
	await hydrated(page);
	const row = page.getByTestId('team-list').getByRole('button').filter({ hasText: email });
	await expect(row).toBeVisible();
	await row.click();
	const detail = page.getByTestId('member-detail');
	await expect(detail).toBeVisible();
	return detail;
}

/** The member's pane, `Roles & permissions`, `Manage roles`, then Assign/Revoke of `role`. Returns the open roles sheet. */
export async function changeMemberRole(
	page: Page,
	email: string,
	role: string,
	action: 'Assign' | 'Revoke'
): Promise<Locator> {
	const sheet = await openMemberRoles(page, email);
	const row = sheet.getByRole('listitem').filter({ has: page.getByText(role, { exact: true }) });
	await row.getByRole('button', { name: action }).click();
	return sheet;
}

/** The roles sheet of a member, opened from their pane (nothing changed). */
export async function openMemberRoles(page: Page, email: string): Promise<Locator> {
	const detail = await openMember(page, email);
	await detail.getByRole('tab', { name: 'Roles & permissions' }).click();
	await detail.getByRole('button', { name: 'Manage roles' }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet.getByRole('heading', { name: /^Roles for / })).toBeVisible();
	return sheet;
}

/** Inside a company: deactivate the role the suite made (a role is never deleted). Typed confirmation, as on screen. */
export async function deactivateRole(page: Page, name: string): Promise<void> {
	const link = await findRoleLink(page, name);
	if (!link) throw new Error(`role not listed: ${name}`);
	await link.click();
	await page.getByRole('button', { name: 'Deactivate', exact: true }).click();
	const dialog = page.getByRole('alertdialog');
	await dialog.getByRole('textbox').fill(name);
	await dialog.getByRole('button', { name: 'Deactivate role' }).click();
}

/**
 * Inside a company: deactivate the suite's member (never deleted), from the footer of their pane. The dialog is the
 * leaver hand-over form (ADR 0077): their work goes to the default choice, their team lead, and the audited reason is
 * required. It closes only once Go has answered the deactivation.
 */
export async function deactivateMember(page: Page, email: string): Promise<void> {
	const detail = await openMember(page, email);
	await detail.getByRole('button', { name: 'Deactivate', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: /^Deactivate / });
	await dialog.getByRole('textbox', { name: /^Reason/ }).fill('live suite cleanup');
	await dialog.getByRole('button', { name: 'Deactivate', exact: true }).click();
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
