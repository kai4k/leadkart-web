import {
	LIVE_USER_CHOSEN_PASSWORD,
	LIVE_USER_PASSWORD,
	cleanup,
	expect,
	expectClean,
	liveApi,
	liveEmail,
	liveName,
	livePhone,
	signIn,
	signedInAsOwnPerson,
	test
} from './live-spec-actions.ts';
import {
	activateInactive,
	addMember,
	asOwnPersonInCompany,
	assignManager,
	changeMemberRole,
	enterCompany,
	firstSignIn,
	hydrated,
	markMemberLeft,
	membershipIdOf,
	openMember,
	reactivateMember,
	scopeFingerprint,
	refusedSignIn,
	signedOut,
	switchOffIfActive,
	switchOffMember
} from './flows.ts';
import { asRecord } from './api.ts';

/**
 * The three account states (Active, Inactive, Left; ADR 0079) on the real Go, as a LeadKart staff person inside
 * Acme Pharma: switch a member off, bring them back with a fresh temporary password, mark a switched-off member as left
 * (the hand-over runs) and reactivate them, and a switched-off member as the manager somebody reports to. Members are
 * only ever switched off at the end, never deleted. Serial: each test builds on its own members, not on another's.
 */
signedInAsOwnPerson(import.meta.filename);
test.describe.configure({ mode: 'serial' });

const person = (key: string, last: string) => ({
	email: liveEmail(key),
	first: 'Live',
	last
});
const cycler = person('cycler', 'Cycler');
const changer = person('changer', 'Changer');
const leaver = person('leaver', 'Leaver');
const manager = person('manager', 'Manager');
const report = person('report', 'Report');
const boss = person('boss', 'Boss');
const admin = person('admin', 'Admin');
const everyone = [cycler, changer, leaver, manager, boss, report, admin];

/** A company role with a level (20): whoever holds it is senior to a member with no role. */
const SENIOR_ROLE = 'Sales Manager';

/**
 * Go's temporary passwords (credentials.go newTemporaryPassword): at least 16 characters, the first a letter or a digit,
 * which is what lets the web write them into a CSV with no formula guard (review T14 minor 2).
 */
const TEMP_PASSWORD_MIN = 16;
const TEMP_PASSWORD_FIRST = /^[A-Za-z0-9]/;

test('switch off, then activate: a fresh temporary password signs in and must be changed', async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	await enterCompany(page);
	await addMember(page, { ...cycler, password: LIVE_USER_PASSWORD });
	await switchOffMember(page, cycler.email, 'live suite: switch off');

	// switched off, they cannot sign in with the password they had
	const outside = await signedOut(browser, baseURL!);
	try {
		await refusedSignIn(await outside.newPage(), cycler.email, LIVE_USER_PASSWORD);
	} finally {
		await outside.close();
	}

	const passwords = await activateInactive(page, [cycler.email]);
	const temporary = passwords.get(cycler.email);
	expect(temporary, 'a person active nowhere is issued a temporary password').toBeTruthy();
	expect(temporary!.length).toBeGreaterThanOrEqual(TEMP_PASSWORD_MIN);
	expect(temporary).toMatch(TEMP_PASSWORD_FIRST);
	expect(temporary).not.toBe(LIVE_USER_PASSWORD);
	expectClean(diag);

	// the temporary password signs in, and the app makes them choose their own
	const again = await signedOut(browser, baseURL!);
	try {
		const fresh = await again.newPage();
		await firstSignIn(fresh, cycler.email, temporary!, LIVE_USER_CHOSEN_PASSWORD);
		await fresh.waitForURL(/\/home$/);
		await hydrated(fresh);
	} finally {
		await again.close();
	}
});

test('a member who changed their password and is active nowhere gets a new temporary password when activated', async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	await enterCompany(page);
	await addMember(page, { ...changer, password: LIVE_USER_PASSWORD });
	const own = await signedOut(browser, baseURL!);
	try {
		await firstSignIn(
			await own.newPage(),
			changer.email,
			LIVE_USER_PASSWORD,
			LIVE_USER_CHOSEN_PASSWORD
		);
	} finally {
		await own.close();
	}
	await switchOffMember(page, changer.email, 'live suite: switch off');

	const passwords = await activateInactive(page, [changer.email]);
	const temporary = passwords.get(changer.email);
	expect(temporary, 'their own password is not kept: nobody else signs them in').toBeTruthy();
	expect(temporary!.length).toBeGreaterThanOrEqual(TEMP_PASSWORD_MIN);
	expect(temporary).toMatch(TEMP_PASSWORD_FIRST);
	expect(temporary).not.toBe(LIVE_USER_CHOSEN_PASSWORD);
	expectClean(diag);

	// the password they chose is refused now; the temporary one signs in
	const outside = await signedOut(browser, baseURL!);
	try {
		await refusedSignIn(await outside.newPage(), changer.email, LIVE_USER_CHOSEN_PASSWORD);
		const signedIn = await outside.newPage();
		await signIn(signedIn, changer.email, temporary!);
		await signedIn.waitForURL(/\/must-change-password/);
	} finally {
		await outside.close();
	}
});

test('mark as left from switched off runs the hand-over; reactivate brings them back', async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	await enterCompany(page);
	await addMember(page, { ...leaver, password: LIVE_USER_PASSWORD });
	await switchOffMember(page, leaver.email, 'live suite: switch off');
	await markMemberLeft(page, leaver.email, 'live suite: left', 'inactive');

	// in the Left chip, with the hand-over's tray (nothing to hand over, and it says so)
	const detail = await openMember(page, leaver.email, 'left');
	await expect(detail.getByText('Left', { exact: true }).first()).toBeVisible();
	await expect(detail.getByTestId('handover-tray')).toBeVisible();
	expectClean(diag);

	const temporary = await reactivateMember(page, leaver.email);
	expect(temporary, 'a returning leaver is active nowhere: a new temporary password').toBeTruthy();
	expect(temporary!.length).toBeGreaterThanOrEqual(TEMP_PASSWORD_MIN);
	expect(temporary).toMatch(TEMP_PASSWORD_FIRST);
	const back = await openMember(page, leaver.email);
	await expect(back.getByRole('button', { name: 'Switch off', exact: true })).toBeVisible();

	const outside = await signedOut(browser, baseURL!);
	try {
		await firstSignIn(await outside.newPage(), leaver.email, temporary!, LIVE_USER_CHOSEN_PASSWORD);
	} finally {
		await outside.close();
	}
	expectClean(diag);
});

test('an inactive member can still be chosen as a manager and as a lead owner', async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	await enterCompany(page);
	for (const m of [manager, boss, report, admin]) {
		await addMember(page, { ...m, password: LIVE_USER_PASSWORD });
	}
	// a manager is strictly more senior than their report (Go's rule), so the two managers hold a role with a level
	for (const [m, role] of [
		[manager, SENIOR_ROLE],
		[boss, SENIOR_ROLE],
		[admin, 'Administrator']
	] as const) {
		const roles = await changeMemberRole(page, m.email, role, 'Assign');
		await expect(page.getByText('Role assigned')).toBeVisible();
		await roles.getByRole('button', { name: 'Done' }).click();
	}
	await switchOffMember(page, manager.email, 'live suite: switch off');

	// the switched-off member is offered as a manager, and Go accepts the link
	await assignManager(page, report.email, manager);

	// the reports of a member move under the switched-off member too (Go's transfer, ADR 0076 L8 and ADR 0079); the
	// pane offers "Move reports" only to a leaver whose reports the hand-over skipped, so the call goes as the page makes it
	await assignManager(page, report.email, boss);
	const api = liveApi(page, await scopeFingerprint(page));
	const moved = await api(
		'POST',
		`/api/v1/users/${await membershipIdOf(api, boss.email)}/reports/transfer`,
		{ manager_id: await membershipIdOf(api, manager.email), reason: 'live suite: move reports' }
	);
	expect(moved.status).toBe(200);
	expect(asRecord(moved.body).moved).toEqual([await membershipIdOf(api, report.email)]);
	expect(asRecord(moved.body).skipped ?? []).toEqual([]);

	const under = await openMember(page, report.email);
	await expect(under.getByTestId('member-manager')).toContainText('Live Manager');
	expectClean(diag);

	// a lead's owner may be the switched-off member too: the company's administrator (a person of the company, not
	// LeadKart staff) makes a lead and hands it to them, as the page's own calls do
	const outside = await signedOut(browser, baseURL!);
	try {
		const own = await outside.newPage();
		await firstSignIn(own, admin.email, LIVE_USER_PASSWORD, LIVE_USER_CHOSEN_PASSWORD);
		const asAdmin = liveApi(own, await scopeFingerprint(own, '/settings/users'));
		const ownerId = await membershipIdOf(asAdmin, manager.email);
		const created = await asAdmin('POST', '/api/v1/crm/leads', {
			contact_name: liveName('lead'),
			city: 'Ludhiana',
			pincode: '141001',
			phone_e164: livePhone('lead')
		});
		expect(created.status, JSON.stringify(created.body)).toBe(201);
		const assigned = await asAdmin(
			'POST',
			`/api/v1/crm/leads/${asRecord(created.body).id as string}/assign`,
			{ assignee_membership_id: ownerId, reason: 'live suite: owner switched off' }
		);
		expect(assigned.status, JSON.stringify(assigned.body)).toBe(200);
		expect(asRecord(assigned.body).assignee_membership_id).toBe(ownerId);
	} finally {
		await outside.close();
	}
});

test.afterAll(async ({ browser, baseURL }) => {
	// Nothing is ever deleted: whoever the run left active is switched off (a member already switched off or left is
	// not offered Switch off; that is not a failure).
	await asOwnPersonInCompany(browser, baseURL!, async (page) => {
		for (const m of everyone) {
			await cleanup(`member ${m.email}`, () => switchOffIfActive(page, m.email));
		}
	});
});
