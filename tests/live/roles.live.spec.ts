import {
	LIVE_USER_CHOSEN_PASSWORD,
	LIVE_USER_PASSWORD,
	cleanup,
	expect,
	expectClean,
	liveEmail,
	liveName,
	signedInAsOwnPerson,
	test
} from './live-spec-actions.ts';
import {
	addMember,
	asOwnPersonInCompany,
	signedOut,
	changeMemberRole,
	createRole,
	switchOffMember,
	deactivateRole,
	retireRole,
	enterCompany,
	findRoleLink,
	firstSignIn,
	hydrated,
	openMemberRoles,
	setRolePermissions
} from './flows.ts';

/**
 * The whole role life as LeadKart staff, inside Acme Pharma: create, edit, list, assign, refuse
 * deactivation while held, unassign, deactivate. The file's own person (people.ts) manages a company's members and
 * roles and may assign the company's Administrator (`platform.tenants.ownership`), not a super user. Roles are only
 * ever deactivated ("Delete" on screen is `POST /v1/roles/{id}/deactivate`); the members are deactivated at the end.
 * Serial: each step builds on the last.
 */
signedInAsOwnPerson(import.meta.filename);
test.describe.configure({ mode: 'serial' });

const roleName = liveName('role');
const renamed = liveName('role-renamed');
const holder = { email: liveEmail('holder'), first: 'Live', last: 'Holder' };
const tenantAdmin = { email: liveEmail('tenant-admin'), first: 'Live', last: 'TenantAdmin' };

test('create a role, edit its name and permissions, see it in the list', async ({ page, diag }) => {
	await enterCompany(page);
	await createRole(page, roleName, 50);

	await page.getByRole('textbox', { name: 'Name' }).fill(renamed);
	await page.getByRole('button', { name: 'Save properties' }).click();
	await expect(page.getByText('Saved.')).toBeVisible();
	await setRolePermissions(page, ['crm.leads.read']);

	// a reload shows what Go kept
	await page.reload();
	await hydrated(page);
	// the open tab is in the address (`urlTab`): the reload comes back on Permissions, the name is on Overview
	await page.getByRole('tab', { name: 'Overview' }).click();
	await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue(renamed);
	await page.getByRole('tab', { name: 'Permissions' }).click();
	await expect(page.getByRole('checkbox', { name: 'crm.leads.read', exact: true })).toBeChecked();

	expect(await findRoleLink(page, renamed), 'the renamed role is in the list').not.toBeNull();
	expect(await findRoleLink(page, roleName), 'the old name is gone').toBeNull();
	expectClean(diag);
});

test('assign the role to a member', async ({ page, diag }) => {
	await enterCompany(page);
	await addMember(page, { ...holder, password: LIVE_USER_PASSWORD });
	const sheet = await changeMemberRole(page, holder.email, renamed, 'Assign');
	await expect(page.getByText('Role assigned')).toBeVisible();
	await sheet.getByRole('button', { name: 'Done' }).click();

	// reopened from the refreshed row, the sheet lists it as assigned
	const reopened = await openMemberRoles(page, holder.email);
	await expect(reopened.getByRole('list', { name: 'Assigned roles' })).toContainText(renamed);
	expectClean(diag);
});

test('deactivating a role someone holds is refused, with the reason on screen', async ({
	page,
	diag
}) => {
	await enterCompany(page);
	await deactivateRole(page, renamed);
	const dialog = page.getByRole('alertdialog');
	await expect(dialog).toContainText('People still hold this role');
	await expect(dialog).toContainText('1 person holds this role');
	// exactly one refusal, and only this one: the deactivate of a role someone holds
	const refusal = { method: 'POST', path: /\/api\/v1\/roles\/[^/]+\/deactivate/, status: 409 };
	expect(diag.api4xx).toHaveLength(1);
	expect(diag.api4xx[0]).toMatch(/^POST \/api\/v1\/roles\/[^/]+\/deactivate -> 409$/);
	expectClean(diag, { allow4xx: [refusal] });
	// the role is still in the list
	await page.keyboard.press('Escape');
	expect(await findRoleLink(page, renamed)).not.toBeNull();
});

test('unassign the role: the sheet shows it gone', async ({ page, diag }) => {
	await enterCompany(page);
	const sheet = await changeMemberRole(page, holder.email, renamed, 'Revoke');
	await expect(page.getByText('Role revoked')).toBeVisible();
	await expect(sheet.getByRole('list', { name: 'Assigned roles' })).toHaveCount(0);
	expectClean(diag);
});

test('with nobody holding it the role deactivates and leaves the active list', async ({
	page,
	diag
}) => {
	await enterCompany(page);
	// the previous step revoked it: reopened, nothing is assigned
	const sheet = await openMemberRoles(page, holder.email);
	await expect(sheet.getByText('No roles assigned.')).toBeVisible();
	await sheet.getByRole('button', { name: 'Done' }).click();

	await deactivateRole(page, renamed);
	await expect(page.getByRole('alertdialog')).toBeHidden();
	expect(await findRoleLink(page, renamed), 'gone from the active list').toBeNull();
	expectClean(diag);
});

test('only LeadKart staff create roles: a company administrator is not offered Create role', async ({
	page,
	browser,
	baseURL,
	diag
}) => {
	await enterCompany(page);
	await addMember(page, { ...tenantAdmin, password: LIVE_USER_PASSWORD });
	const sheet = await changeMemberRole(page, tenantAdmin.email, 'Administrator', 'Assign');
	await expect(page.getByText('Role assigned')).toBeVisible();
	await sheet.getByRole('button', { name: 'Done' }).click();
	expectClean(diag);

	const context = await signedOut(browser, baseURL!);
	try {
		const admin = await context.newPage();
		await firstSignIn(admin, tenantAdmin.email, LIVE_USER_PASSWORD, LIVE_USER_CHOSEN_PASSWORD);
		await admin.goto('/settings/roles');
		await hydrated(admin);
		await expect(admin.getByRole('heading', { level: 1, name: 'Roles' })).toBeVisible();
		await expect(admin.getByRole('link', { name: /Company Owner/ })).toBeVisible();
		await expect(admin.getByRole('link', { name: 'Create role' })).toHaveCount(0);
		await expect(admin.getByRole('button', { name: 'Create role' })).toHaveCount(0);

		// typed into the address bar the form is refused too, not shown
		await admin.goto('/settings/roles/new');
		await expect(admin.getByRole('button', { name: 'Create role' })).toHaveCount(0);
	} finally {
		await context.close();
	}
});

test.afterAll(async ({ browser, baseURL }) => {
	// Nothing is ever deleted: the suite's members are switched off, and a role the run left active too. A switched-off
	// member still holds their roles (ADR 0079), so the holder lets go of the role first, or a run that failed before
	// "unassign" would leave the role held, and its deactivation refused, run after run.
	await asOwnPersonInCompany(browser, baseURL!, async (page) => {
		await cleanup(`role revoke from ${holder.email}`, async () => {
			const sheet = await openMemberRoles(page, holder.email);
			const revoke = sheet
				.getByRole('listitem')
				.filter({ has: page.getByText(renamed, { exact: true }) })
				.getByRole('button', { name: 'Revoke' });
			if ((await revoke.count()) > 0) {
				await revoke.click();
				await expect(page.getByText('Role revoked')).toBeVisible();
			}
			await sheet.getByRole('button', { name: 'Done' }).click();
		});
		for (const m of [holder, tenantAdmin]) {
			await cleanup(`member ${m.email}`, () => switchOffMember(page, m.email));
		}
		for (const name of [renamed, roleName]) {
			await cleanup(`role ${name}`, async () => {
				if (await findRoleLink(page, name)) await retireRole(page, name);
			});
		}
	});
});
