import { CustomerImportRow } from '../../src/lib/api/generated/openapi-zod.ts';
import { fake } from '../support/fake/playwright.ts';
import { asRecord } from './api.ts';
import { chunkBody } from './import-flows.ts';
import {
	LIVE_USER_CHOSEN_PASSWORD,
	LIVE_USER_PASSWORD,
	cleanup,
	expect,
	expectClean,
	liveEmail,
	liveApi,
	liveName,
	ownSessionFor,
	signIn,
	test
} from './live-spec-actions.ts';
import {
	addMember,
	asOwnPersonInCompany,
	changeMemberRole,
	createRole,
	switchOffMember,
	retireRole,
	dockApps,
	dockNav,
	firstSignIn,
	hydrated,
	scopeFingerprint,
	setRolePermissions
} from './flows.ts';

/**
 * A member with the smallest useful role signs in for the first time (Go flags the initial password, so the app
 * makes them choose one) and sees only what the role allows. The role, `crm.leads.read` alone, and the member are
 * made through the UI in Acme Pharma by the file's own person (a LeadKart staff member who manages a company's members
 * and roles, people.ts) and are only ever deactivated.
 */
test.describe.configure({ mode: 'serial' });
test.use({ storageState: { cookies: [], origins: [] } });
// the tests start signed out; the file's own sign-in is for its beforeAll and afterAll (its person makes the role and member)
ownSessionFor(import.meta.filename);

const role = liveName('viewer-role');
const member = { email: liveEmail('viewer'), first: 'Live', last: 'Viewer' };

test.beforeAll(async ({ browser, baseURL }) => {
	await asOwnPersonInCompany(browser, baseURL!, async (page) => {
		await createRole(page, role, 50);
		await setRolePermissions(page, ['crm.leads.read']);
		await addMember(page, { ...member, password: LIVE_USER_PASSWORD });
		const sheet = await changeMemberRole(page, member.email, role, 'Assign');
		await expect(page.getByText('Role assigned')).toBeVisible();
		await sheet.getByRole('button', { name: 'Done' }).click();
	});
});

test.afterAll(async ({ browser, baseURL }) => {
	await asOwnPersonInCompany(browser, baseURL!, async (page) => {
		// a role somebody still holds cannot be deactivated: let go of it first
		await cleanup(`role revoke from ${member.email}`, async () => {
			const sheet = await changeMemberRole(page, member.email, role, 'Revoke');
			await expect(page.getByText('Role revoked')).toBeVisible();
			await sheet.getByRole('button', { name: 'Done' }).click();
		});
		await cleanup(`role ${role}`, () => retireRole(page, role));
		await cleanup(`member ${member.email}`, () => switchOffMember(page, member.email));
	});
});

test('the first sign-in sets a new password; the dock then shows only what the role allows', async ({
	page,
	diag
}) => {
	await firstSignIn(page, member.email, LIVE_USER_PASSWORD, LIVE_USER_CHOSEN_PASSWORD);
	await page.waitForURL(/\/home$/);
	await hydrated(page);

	// Own tasks, own scorecard and own team records need no permission (nav.ts); Leads is what crm.leads.read adds.
	expect(await dockApps(page)).toEqual(['home', 'leads', 'tasks', 'reports', 'team', 'settings']);

	// what the role allows opens
	await dockNav(page).getByRole('link', { name: 'Leads' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Leads' })).toBeVisible();
	// a stack without a captcha key issues no challenge (Go ADR 0093)
	expectClean(diag, { allow4xx: ['GET /api/auth/login-challenge -> 404'] });
});

test('a route the role does not allow sends the member home, with no crash', async ({
	page,
	diag
}) => {
	await signIn(page, member.email, LIVE_USER_CHOSEN_PASSWORD);
	await page.waitForURL(/\/home$/);

	// typed into the address bar: the app's guard answers with the redirect it defines (303 to the dashboard)
	for (const forbidden of ['/settings/users', '/settings/roles', '/operator/tenants', '/orders']) {
		await page.goto(forbidden);
		await page.waitForURL(/\/home$/);
		await hydrated(page);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	}
	// and a route that does not exist at all is the app's own 404 page, not a crash
	const missing = await page.goto('/this-route-does-not-exist');
	expect(missing?.status()).toBe(404);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	// a stack without a captcha key issues no challenge (Go ADR 0093)
	expectClean(diag, { allow4xx: ['GET /api/auth/login-challenge -> 404'] });
});

// The import permissions are Administrator-tier only (identity authority/admin_tier.go:47-51), so a level-50 member can
// never hold crm.customers.import, by name or implied: its gate, authn.RequirePermission (authn.go:236-253), answers 403
// `forbidden` before the body is read, and the inbox's RequireAnyPermission over the five import permissions
// (imports/ports/http.go:53-60; authn.go:285-299) answers the same.
test('an import is refused below the Administrator tier: 403 forbidden on the customers bulk route, its retry and the inbox', async ({
	page,
	diag
}) => {
	await signIn(page, member.email, LIVE_USER_CHOSEN_PASSWORD);
	await page.waitForURL(/\/home$/);
	await hydrated(page);
	// the member's own calls carry the page's context fingerprint (their Leads list is the first API call)
	const api = liveApi(page, await scopeFingerprint(page, '/leads'), {
		'x-command-id': crypto.randomUUID()
	});
	const rows = [
		fake(CustomerImportRow, { source_key: liveName('perm-c'), name: liveName('perm-c') })
	];
	const refused = [
		await api(
			'POST',
			'/api/v1/crm/customers/bulk',
			chunkBody(true, { file: 'live-permission.xlsx', rows })
		),
		await api('POST', '/api/v1/crm/customers/bulk/retry', {
			row_id: crypto.randomUUID(),
			version: 0
		}),
		await api('GET', '/api/v1/imports/inbox')
	];
	for (const answer of refused) {
		expect(answer.status).toBe(403);
		expect(asRecord(answer.body).error).toBe('forbidden');
	}
	expectClean(diag);
});
