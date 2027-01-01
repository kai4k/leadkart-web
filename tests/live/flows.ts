/**
 * The UI flows more than one live spec drives (enter a company, create a role, add a member, assign a role).
 * Each one is the same sequence of clicks a person makes; none calls the API. Records are named by the caller
 * with `liveName` (live-spec-actions.ts) and only ever switched off or deactivated, never deleted.
 */
import {
	expect,
	type Browser,
	type BrowserContext,
	type Locator,
	type Page
} from '@playwright/test';
import { asRecord, scopeContextIn, type Api } from './api.ts';
import { COMPANY } from './live-company.ts';
import {
	nextOwnCode,
	ownClient,
	sharedPrefix,
	signIn,
	sessionState,
	test
} from './live-spec-actions.ts';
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
	// the company is picked in the list (page state), then "Open company" is the one entry
	await pickCompany(page, name);
	await page.getByRole('button', { name: 'Open company' }).click();
	const reason = page.getByRole('dialog', { name: /^Enter / });
	await reason.getByLabel(/^Reason/).selectOption({ label: 'Customer support request' });
	await reason.getByLabel(/^Details/).fill('live suite');
	const enter = reason.getByRole('button', { name: 'Enter company' });
	await enter.click();
	await confirmItsYou(page, enter, page.getByRole('heading', { level: 1, name }));
	await page.waitForURL(/\/operator\/scope\/profile$/);
	await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

/**
 * The "Confirm it's you" code a dialog asks when the session's step-up is more than 5 minutes old: waits for the
 * dialog to either ask or let the click through (`arrived`), and answers with the running file's person's next code.
 */
export async function confirmItsYou(page: Page, submit: Locator, arrived: Locator): Promise<void> {
	const field = page.getByTestId('step-up');
	await expect(field.or(arrived).first()).toBeVisible();
	if (!(await field.isVisible())) return;
	await field.getByRole('textbox').fill(await nextOwnCode());
	await submit.click();
}

/** Companies, with `name` open beside the list (page state: no id in the address bar). */
async function pickCompany(page: Page, name: string): Promise<void> {
	await page.goto('/operator/tenants');
	await hydrated(page);
	await page
		.getByTestId('companies-list')
		.getByRole('button')
		.filter({ has: page.locator('[data-part="title"]').filter({ hasText: exactText(name) }) })
		.click();
}

/**
 * Companies, pick `name`, Impersonate with a reason for 15 minutes: the BFF holds the session's
 * scoped token and the operator lands on the company's Home, under the impersonation banner. Resolves with the create
 * answer the page read (what the browser saw of it).
 */
export async function impersonate(page: Page, name = COMPANY): Promise<Record<string, unknown>> {
	await pickCompany(page, name);
	await page.getByRole('button', { name: 'Impersonate', exact: true }).click();
	await page.getByRole('textbox', { name: /reason/i }).fill('live suite: impersonation check');
	await page.getByLabel(/duration/i).fill('15');
	const start = page.getByRole('button', { name: /start impersonation/i });
	const banner = page.getByRole('region', { name: 'Impersonation session' });
	// a 403 is the ask for a code (`confirmItsYou`): the answer wanted is the one after it
	const answered = page.waitForResponse(
		(r) =>
			r.request().method() === 'POST' &&
			new URL(r.url()).pathname === '/api/v1/platform/impersonation/sessions' &&
			r.status() !== 403
	);
	await start.click();
	await confirmItsYou(page, start, banner);
	const created = await answered;
	await page.waitForURL(/\/home$/);
	await expect(banner).toBeVisible();
	return asRecord(await created.json());
}

/** End the held session from its banner: back on Companies, as the operator. */
export async function endImpersonation(page: Page): Promise<void> {
	await page
		.getByRole('region', { name: 'Impersonation session' })
		.getByRole('button', { name: 'End impersonation' })
		.click();
	await page.waitForURL(/\/operator\/tenants$/);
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
	// no next page is on its way: the "Load more" button is busy while one is
	const loaded = () => expect(list.locator('button[aria-busy="true"]')).toHaveCount(0);
	await loaded();
	const title = page.locator('[data-part="title"]').filter({ hasText: exactText(name) });
	for (;;) {
		const link = list.getByRole('link').filter({ has: title });
		if ((await link.count()) > 0) return link;
		const more = list.getByRole('button', { name: 'Load more' });
		if (!(await more.isVisible())) return null;
		await more.click();
		await loaded();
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

/**
 * Inside a company: Members, Add member, fill the form. Resolves when the sheet says the member was added. The typed
 * password is this company's login, whoever the person is elsewhere (a login is (company, email), ADR 0079 amendment).
 */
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

type MemberChip = 'active' | 'inactive' | 'left';

/**
 * The company's Members list on the `status` chip, searched for `search` (an email, or the start the run's emails
 * share). Resolves with the rows that carry it once the list has answered: the rows, or "No member matches".
 */
async function searchMembers(page: Page, search: string, status: MemberChip): Promise<Locator> {
	await page.goto(
		status === 'active' ? '/operator/scope/members' : `/operator/scope/members?status=${status}`
	);
	await hydrated(page);
	// the search is debounced: the list (and the Activate sheet, which takes the page's filters) is narrowed once the
	// read with the search has answered; an unfiltered list can already show a matching row before then. The app sends
	// the trimmed text, and only from 2 characters (searchReady)
	const q = search.trim();
	if (q.length < 2)
		throw new Error(`searchMembers: "${search}" is too short for the Members search`);
	await Promise.all([
		page
			.waitForResponse(
				(r) => {
					const url = new URL(r.url());
					return url.pathname === '/api/v1/users' && url.searchParams.get('q') === q;
				},
				{ timeout: 15_000 }
			)
			.catch(() => {
				throw new Error(`the Members list never read its search q=${q}`);
			}),
		page.getByRole('searchbox', { name: 'Search team members' }).fill(search)
	]);
	const list = page.getByTestId('team-list');
	const rows = list.getByRole('button').filter({ hasText: search });
	await expect(
		rows.first().or(list.getByRole('heading', { name: 'No member matches' }))
	).toBeVisible();
	return rows;
}

/**
 * Open the person in the company's Members list: found by their email in the search box (the shared company lists
 * more members than one page holds), their row clicked, and the member opens beside the list as page state, not at a
 * URL of their own. `status` is the chip the list opens on (Active is the default, Inactive and Left are chips).
 */
export async function openMember(
	page: Page,
	email: string,
	status: MemberChip = 'active'
): Promise<Locator> {
	const row = await searchMembers(page, email, status);
	await expect(row).toBeVisible();
	await row.click();
	const detail = page.getByTestId('member-detail');
	await expect(detail).toBeVisible();
	await expect(detail).toContainText(email);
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

/** `deactivateRole` for a cleanup: the dialog stays open on a refusal, so waiting it out reports one. */
export async function retireRole(page: Page, name: string): Promise<void> {
	await deactivateRole(page, name);
	await expect(page.getByRole('alertdialog')).toBeHidden();
}

/**
 * Inside a company: switch the suite's member off (never deleted; ADR 0079), from the footer of their pane. Nothing is
 * handed over: they only cannot sign in. The reason is required and audited; the dialog closes only once Go answered.
 */
export async function switchOffMember(
	page: Page,
	email: string,
	reason = 'live suite cleanup'
): Promise<void> {
	const detail = await openMember(page, email);
	await detail.getByRole('button', { name: 'Switch off', exact: true }).click();
	const dialog = page.getByRole('alertdialog', { name: /^Switch off / });
	await dialog.getByRole('textbox', { name: /^Reason/ }).fill(reason);
	await dialog.getByRole('button', { name: 'Switch off', exact: true }).click();
	await expect(dialog).toBeHidden();
}

/**
 * Cleanup of a member that may not exist, or be switched off or left already (a test that did not get that far): switch
 * them off when the Active chip lists them, and do nothing when it does not.
 */
export async function switchOffIfActive(page: Page, email: string): Promise<void> {
	const row = await searchMembers(page, email, 'active');
	if ((await row.count()) > 0) await switchOffMember(page, email);
}

/**
 * Inside a company: mark an Active or Inactive member as left (ADR 0077, 0079), from the footer of their pane: the
 * work goes where the dialog's defaults say (their team lead) and the reason is required and audited. Resolves once
 * the dialog has closed, that is once Go answered.
 */
export async function markMemberLeft(
	page: Page,
	email: string,
	reason: string,
	status: 'active' | 'inactive' = 'active'
): Promise<void> {
	const detail = await openMember(page, email, status);
	await detail.getByRole('button', { name: 'Mark as left', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: /^Mark .* as left$/ });
	await dialog.getByRole('textbox', { name: /^Reason/ }).fill(reason);
	await dialog.getByRole('button', { name: 'Mark as left', exact: true }).click();
	await expect(dialog).toBeHidden();
}

/** The one-time password shown in `scope` (`temporary-password`: an activation's result row, the Reactivate dialog). */
async function passwordOf(scope: Locator): Promise<string> {
	const secret = scope.getByTestId('temporary-password');
	await expect(secret).toBeVisible();
	return (await secret.innerText()).trim();
}

/**
 * Inside a company: Team, the Inactive chip, "Activate members", tick these members (found by email in the Team
 * search the sheet inherits), "Activate selected", read each one's temporary password off the result (shown once),
 * Done. The map is email to this company's temporary password: everyone gets one (a login is (company, email)).
 */
export async function activateInactive(page: Page, emails: string[]): Promise<Map<string, string>> {
	// one search narrows the sheet's list to these members: their emails share the run's prefix
	await searchMembers(page, sharedPrefix(emails), 'inactive');
	await page.getByRole('button', { name: 'Activate members' }).click();
	const sheet = page.getByRole('dialog', { name: 'Activate members' });
	await expect(sheet).toBeVisible();
	for (const email of emails) {
		const row = sheet.getByRole('row').filter({ hasText: email });
		await expect(row).toBeVisible();
		await row.getByRole('checkbox').check();
	}
	await sheet.getByRole('button', { name: `Activate selected (${emails.length})` }).click();
	const result = page.getByRole('dialog', {
		name: new RegExp(`^${emails.length} members? activated$`)
	});
	await expect(result).toBeVisible();
	const passwords = new Map<string, string>();
	for (const email of emails) {
		passwords.set(email, await passwordOf(result.getByRole('row').filter({ hasText: email })));
	}
	await result.getByRole('button', { name: 'Done' }).click();
	await expect(result).toBeHidden();
	return passwords;
}

/**
 * Inside a company: bring a member who has left back (Reactivate, from their pane in the Left chip). Resolves with
 * the one-time temporary password the dialog shows: this company's login (a login is (company, email)).
 */
export async function reactivateMember(page: Page, email: string): Promise<string> {
	const detail = await openMember(page, email, 'left');
	await detail.getByRole('button', { name: 'Reactivate', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: /^Reactivate / });
	await dialog.getByRole('button', { name: 'Reactivate', exact: true }).click();
	const password = await passwordOf(dialog);
	await dialog.getByRole('button', { name: 'Done' }).click();
	await expect(dialog).toBeHidden();
	return password;
}

/**
 * The tenant-context fingerprint the company's pages send with every call of their own (`x-lk-scope-context`), read
 * from `listPage`'s own data (the company's Members list, or a member's own Team page) as the server rendered it: the
 * BFF refuses an API call without it. For a step that has no screen.
 */
export async function scopeFingerprint(
	page: Page,
	listPage = '/operator/scope/members'
): Promise<string> {
	await page.goto(listPage);
	return scopeContextIn(await page.content());
}

/**
 * The membership id of the one member whose email is `email` (any status), read as the company's pages read it. Exactly
 * one hit, or the test stops here rather than send an undefined id on to a misleading 4xx (review T14 minor 4).
 */
export async function membershipIdOf(api: Api, email: string): Promise<string> {
	const found = await api('GET', `/api/v1/users?status=all&q=${encodeURIComponent(email)}`);
	expect(found.status).toBe(200);
	const users = (asRecord(found.body).users as unknown[] | undefined) ?? [];
	expect(users, `members found for ${email}`).toHaveLength(1);
	return asRecord(users[0]).membership_id as string;
}

/** Pick the member whose email is `who.email` in a Combobox that searches the directory (opened, typed into, the hit clicked). */
async function pickMember(
	page: Page,
	combobox: Locator,
	who: { email: string; first: string; last: string }
): Promise<void> {
	await combobox.click();
	// one input event, so one directory search: typed key by key the 38 searches of an email brush Go's rate limit
	await page.getByRole('combobox', { name: /filter/i }).fill(who.email);
	await page.getByRole('option', { name: new RegExp(`^${who.first} ${who.last}`) }).click();
}

/** Inside a company: open `email`'s pane, Assign manager (Change when they have one), pick `to` and save. Resolves when the sheet closed. */
export async function assignManager(
	page: Page,
	email: string,
	to: { email: string; first: string; last: string }
): Promise<void> {
	const pane = await openMember(page, email);
	await pane.getByRole('button', { name: /^(Assign manager|Change)$/ }).click();
	const sheet = page.getByRole('dialog', { name: /^Manager for / });
	await pickMember(page, sheet.getByRole('combobox', { name: 'Reports to' }), to);
	await sheet.getByRole('button', { name: 'Save' }).click();
	await expect(sheet).toBeHidden();
	await expect(pane.getByTestId('member-manager')).toContainText(`${to.first} ${to.last}`);
}

/** On the company picker (after a sign-in of a person in more than one company, or "Switch company"): open `name`. */
export async function chooseCompany(page: Page, name: string): Promise<void> {
	await page.waitForURL(/\/choose-company/);
	await hydrated(page);
	await page.getByRole('button', { name: exactText(name) }).click();
	await page.waitForURL((url) => !url.pathname.startsWith('/choose-company'), { timeout: 20_000 });
}

/**
 * A sign-in the form must refuse: resolves with the status the sign-in action answered, and the page still on
 * /signin. For an Inactive or Left member, a wrong or ended password.
 */
export async function refusedSignIn(page: Page, email: string, password: string): Promise<number> {
	await page.goto('/signin');
	await hydrated(page);
	await page.getByRole('textbox', { name: /email/i }).fill(email);
	await page.getByRole('textbox', { name: /password/i }).fill(password);
	const [response] = await Promise.all([
		page.waitForResponse(
			(r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/signin',
			{ timeout: 20_000 }
		),
		page.getByRole('button', { name: /sign in/i }).click()
	]);
	expect(response.status()).toBeGreaterThanOrEqual(400);
	await expect(page).toHaveURL(/\/signin/);
	return response.status();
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
	await changeInitialPassword(page, email, initial, chosen);
}

/**
 * On the forced password change (a password an admin set): choose `chosen`, which ends the session ("Your password was
 * changed"), then sign in with it. Resolves signed in again; a person in several companies is on the picker.
 */
export async function changeInitialPassword(
	page: Page,
	email: string,
	initial: string,
	chosen: string
): Promise<void> {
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
