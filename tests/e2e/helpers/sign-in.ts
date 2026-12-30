/**
 * Sign-in helper for e2e specs.
 *
 * Pushes fixtures to the Go mock for the auth flow + baseline (app)
 * loads, then drives the signin form. After this returns the user is
 * on /home with cookies set and capabilities baked into the page.
 *
 * Usage pattern in specs:
 *
 *   test.beforeEach(async () => { await resetMock(); });
 *
 *   test('something', async ({ page }) => {
 *     await signInAsTier(page, { tier: 'platform-super', permissions: [...] });
 *     // register additional fixtures specific to this test here:
 *     await registerMock({ method: 'GET', path: '/api/v1/...', status: 200, body: ... });
 *     await page.goto('/...');
 *   });
 */

import type { Page } from '@playwright/test';
import {
	fakeLoginResponse,
	fakeCapabilitiesResponse,
	fakeUserDto,
	fakeSessionDto,
	fakeTenantDto,
	TEST_TENANT_ID,
	TEST_TENANT_SLUG,
	TEST_MEMBERSHIP_ID,
	TEST_PERSON_ID,
	type Tier,
	type Permission
} from './fake-jwt';
import { registerMocks, type MockFixture } from './mock';
import { preferencesMocks } from './preferences-mock';
import { effectivePermissions, IMPERSONATION_CLAIMS, tierOfRank } from '../../support/go-personas';
import {
	homeKindFor,
	homeSummaryFor,
	PURCHASE_SUMMARY,
	REP_REMINDERS
} from '../../support/home-fixtures';
import { fake, fakeCustomerAccount, fakePlatformStats } from '../../support/fake/playwright';
import { documentSettingsFixture } from '../../unit/features/company-settings/company-settings-fixtures';
import { MeMfaResponse } from '../../../src/lib/api/generated/contract/auth.ts';

/** The name of Home's `<h1>`: the greeting ("Hello, Asha" before the clock is read, "Good morning, Asha" after). */
export const HOME_GREETING = /^(Hello|Good (morning|afternoon|evening)), /;

export interface SignInOpts {
	tier: Tier;
	permissions?: Permission[];
	/** The caller's best role level; Go counts admin-tier-only names (imports, settings) only at 10 or lower. */
	rank?: number;
	/** Overrides the tier's default effective_permissions (what Go computes). */
	effective_permissions?: Permission[];
	/** An impersonation session: a platform operator acting inside the company (the token carries `act`). */
	impersonation?: { session_id: string; tenant_display_name: string };
	/**
	 * Register the session's fixtures for this kind of Bearer only (`MockFixture.token`): the company side of an
	 * impersonation session (`'impersonation'`) next to the operator's own session.
	 */
	token?: 'impersonation' | 'own';
	is_super_user?: boolean;
	tenant_id?: string;
	tenant_slug?: string;
	membership_id?: string;
	person_id?: string;
	email?: string;
}

export async function signInAsTier(page: Page, opts: SignInOpts): Promise<void> {
	await registerSessionMocks(page, opts);
	await page.goto('/signin');
	await page.getByRole('textbox', { name: /email/i }).fill(opts.email ?? 'test@example.com');
	await page.getByRole('textbox', { name: /password/i }).fill('Test1234!');
	await page.getByRole('button', { name: /sign in/i }).click();
	await landOnHome(page);
}

/**
 * The landing has rendered and hydrated: Home's heading is there (every Home has one). WebKit can read /home in the URL
 * while the landing still loads, and a spec's own navigation right after the sign-in would be cut by it. (The sign-in
 * lands by a client-side navigation, so the hydration marker alone is already set by the sign-in page; a wait for an
 * idle network would fire the app's idle-time imports a spec's next `goto` then aborts.)
 */
export async function landOnHome(page: Page): Promise<void> {
	await page.waitForURL(/\/home$/);
	await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
	await page.getByRole('heading', { level: 1, name: HOME_GREETING }).waitFor();
}

/** Companies the specs enter the scope of: LeadKart's own, Acme and the protected one. */
const SCOPED_TENANT_IDS = [
	TEST_TENANT_ID,
	'00000000-0000-4000-8000-0000000000a1',
	'00000000-0000-4000-8000-0000000000c1'
];

function scopeSettingsMocks(): MockFixture[] {
	const none = { items: [], has_more: false };
	return [
		...SCOPED_TENANT_IDS.map((id) => ({
			method: 'GET' as const,
			path: `/api/v1/tenants/${id}/drug-licences`,
			status: 200,
			body: none
		})),
		{ method: 'GET', path: '/api/v1/company/bank-accounts', status: 200, body: none },
		{
			method: 'GET',
			path: '/api/v1/company/document-settings',
			status: 200,
			body: documentSettingsFixture()
		}
	];
}

/**
 * Everything Go answers for a signed-in session of `opts` (the login, the capabilities, Home's reads, the shell's
 * reads), registered without driving the form: a spec that signs in another way (the company picker) uses this.
 */
export async function registerSessionMocks(page: Page, opts: SignInOpts): Promise<void> {
	const tenantId = opts.tenant_id ?? TEST_TENANT_ID;
	const tenantSlug = opts.tenant_slug ?? TEST_TENANT_SLUG;
	const membershipId = opts.membership_id ?? TEST_MEMBERSHIP_ID;
	const personId = opts.person_id ?? TEST_PERSON_ID;
	const email = opts.email ?? 'test@example.com';
	const isPlatform = opts.tier === 'platform-super' || opts.tier === 'platform-staff';
	const isSuperUser = opts.is_super_user ?? opts.tier === 'platform-super';
	// A tenant admin holds `tenant.admin` in its JWT (the seeded Owner / Administrator roles do).
	const permissions = [
		...new Set([
			...(opts.tier === 'tenant-admin' ? ['tenant.admin'] : []),
			...(opts.permissions ?? [])
		])
	];
	const rank = opts.rank ?? (opts.tier === 'tenant-admin' ? 5 : 99);
	// What Go computes from those claims (tests/support/go-personas.ts): never hand-written. A spec may
	// still override it to model a state the rules cannot produce.
	const effective =
		opts.effective_permissions ??
		effectivePermissions(
			opts.impersonation ? IMPERSONATION_CLAIMS : { permissions, isPlatform, isSuperUser, rank }
		);

	const capabilities = fakeCapabilitiesResponse({
		permissions,
		effective_permissions: effective,
		tier: tierOfRank(rank),
		rank,
		is_platform: isPlatform,
		is_super_user: isSuperUser,
		tenant_id: tenantId,
		tenant_slug: tenantSlug,
		membership_id: membershipId,
		person_id: personId,
		email,
		impersonation: opts.impersonation
	});

	const user = fakeUserDto({
		membership_id: membershipId,
		person_id: personId,
		tenant_id: tenantId,
		email,
		// the signed-in person: the name the capabilities carry
		first_name: 'Test',
		last_name: 'User'
	});
	const tenant = fakeTenantDto({ id: tenantId, slug: tenantSlug });
	const session = fakeSessionDto({
		tenant_id: tenantId,
		device_label: 'Test Browser',
		is_current: true
	});
	const homeKind = homeKindFor(capabilities);

	const fixtures: MockFixture[] = [
		// the company-scope settings screens a platform operator opens: nothing filed yet (a spec about one registers
		// its own, last match wins)
		...(isPlatform ? scopeSettingsMocks() : []),
		{
			method: 'POST',
			path: '/api/v1/auth/login',
			status: 200,
			body: fakeLoginResponse({
				is_platform: isPlatform,
				is_super_user: isSuperUser,
				tenant_id: tenantId,
				tenant_slug: tenantSlug,
				membership_id: membershipId,
				sub: personId,
				permission: permissions
			})
		},
		{ method: 'GET', path: '/api/v1/auth/me/capabilities', status: 200, body: capabilities },
		// Account → Security reads the caller's own waiting email-change request (ADR 0078): none by default; a spec about
		// it registers its own (last match wins)
		{
			method: 'GET',
			path: '/api/v1/email-change-requests',
			status: 200,
			body: { requests: [], has_more: false }
		},
		// Account → Security reads the caller's second factor: none by default, so no card (a spec about it registers its
		// own, last match wins)
		{
			method: 'GET',
			path: '/api/v1/auth/me/mfa',
			status: 200,
			body: fake(MeMfaResponse, {
				required: false,
				enrolled: false,
				confirmed_at: null,
				recovery_codes_left: 0
			})
		},
		// Home asks for the summary of the Home this caller gets (the mock matches the path, not the `kind`
		// query, so the right kind is registered here); LeadKart staff read the platform stats instead.
		...(homeKind === 'platform'
			? []
			: [
					{
						method: 'GET' as const,
						path: '/api/v1/home/summary',
						status: 200,
						body: homeSummaryFor(capabilities, homeKind)
					}
				]),
		// a customer's credit account (receivables): the lead page's tray and the quotation sheet's terms hint read it
		// for any customer a spec opens; a spec about the account registers its own (last match wins)
		...(homeKind === 'platform'
			? []
			: [
					{
						method: 'GET' as const,
						// a prefix (the contract check reads `…/customer-accounts*` as GET customer-accounts/{leadId})
						path: '/api/v1/orders/customer-accounts*',
						status: 200,
						body: fakeCustomerAccount({ effective_terms_days: 30 })
					}
				]),
		// Home's Purchase card reads Go's purchase summary itself (drawn only for a caller who may read Purchase)
		...(homeKind === 'platform'
			? []
			: [
					{
						method: 'GET' as const,
						path: '/api/v1/purchase/summary',
						status: 200,
						body: PURCHASE_SUMMARY
					}
				]),
		// the owner Home's "Complete your data" card reads what the company's data misses itself: nothing by default
		// (every record complete); a spec about the gaps registers its own (last match wins)
		...(homeKind === 'platform'
			? []
			: [
					{
						method: 'GET' as const,
						path: '/api/v1/data-completeness',
						status: 200,
						body: { kinds: [], fields: [], to_fix: [], company: { missing: [] } }
					}
				]),
		// the rep Home's "My reminders" reads the caller's own reminders from the leads gateway (not the summary)
		...(homeKind === 'rep'
			? [
					{
						method: 'GET' as const,
						path: '/api/v1/crm/reminders',
						query: { responsible: 'me' },
						status: 200,
						body: REP_REMINDERS
					}
				]
			: []),
		// the signed-in shell reads (and, on a panel change, saves) the person's look
		...(await preferencesMocks(page)),
		// the bell's badge reads the unread count on every signed-in page; nothing waiting unless a spec says so
		{
			method: 'GET',
			path: '/api/v1/notifications/unread-count',
			status: 200,
			body: { unread_count: 0 }
		},
		{ method: 'GET', path: `/api/v1/users/${membershipId}`, status: 200, body: user },
		{
			method: 'GET',
			path: '/api/v1/auth/sessions',
			status: 200,
			body: { has_more: false, sessions: [session] }
		},
		{ method: 'GET', path: `/api/v1/tenants/${tenantId}`, status: 200, body: tenant },
		// Slug lookup is now the canonical filter form `GET /v1/tenants?slug=…`
		// (ADR 0052) returning ListTenantsResponse. The mock-server matches on
		// pathname only — both the bare GET and the slug-filter GET land here.
		{
			method: 'GET',
			path: '/api/v1/tenants',
			status: 200,
			body: { has_more: false, tenants: [tenant] }
		},
		// The operator dashboard (/home for a platform caller) asks for these on first paint.
		...(isPlatform
			? [
					{
						method: 'GET' as const,
						path: '/api/v1/platform/stats',
						status: 200,
						body: fakePlatformStats()
					}
				]
			: [])
	];
	await registerMocks([
		...(opts.token ? fixtures.map((fixture) => ({ ...fixture, token: opts.token })) : fixtures),
		// A held session has the banner read the operator's list for its reason and expiry (the BFF sends that read
		// with the operator's own token, so it is not scoped to one): nothing listed unless a spec registers a session.
		...(opts.impersonation
			? [
					{
						method: 'GET' as const,
						path: '/api/v1/platform/impersonation/sessions',
						status: 200,
						body: { has_more: false, sessions: [] }
					}
				]
			: [])
	]);
}
