import { DEFAULT_PREFERENCES, type Preferences } from '../../src/lib/features/preferences/schema';
import { encodePreferences } from '../../src/lib/features/preferences/codec';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { utils, write } from 'xlsx';
import { test, expect } from '../e2e/helpers/test';
import { appOrigin } from '../e2e/helpers/worker-ports';
import { signInAsTier, type SignInOpts } from '../e2e/helpers/sign-in';
import { resetMock, registerMocks } from '../e2e/helpers/mock';
import {
	fakeTenantDto,
	fakeUserDto,
	TEST_TENANT_ID,
	TEST_TENANT_SLUG
} from '../e2e/helpers/fake-jwt';
import { settleForScan } from '../e2e/helpers/settle';
import { stockBatch, stockMovement, stockProduct } from '../e2e/helpers/stock-fixtures';
import { gstRatesList } from '../e2e/helpers/gst-rate-fixtures';
import { DATA_GAPS } from '../e2e/helpers/completeness-fixtures';
import { ago, inboxPage, notice, unreadCount } from '../e2e/helpers/notification-fixtures';
import { ACME, enterAcme, giveScopeReason } from '../e2e/helpers/enter-scope';
import { parkCompanyChoice } from '../e2e/helpers/company-choice';
import { parkMfaChallenge } from '../e2e/helpers/mfa';
import { NO_LEAVER_REPORTS } from '../e2e/helpers/member-reads';
import {
	documentSettingsFixture,
	settingsFixture
} from '../unit/features/company-settings/fixtures';
import { calendarAt } from '../../src/lib/features/targets/view-models';
import {
	LeadWalletEntryDto,
	LeadWalletResponse,
	MarketplaceLeadDetailDto,
	MarketplaceLeadDto,
	BulkImportRowResult,
	BulkLandedRow,
	SalesTargetHistoryResponse,
	SalesTargetNode,
	SalesTargetsResponse,
	PurchaseDto,
	SearchResponse,
	OrderAdvanceDto,
	OrderStockDto,
	StockShortfallDto,
	ReactivateUserResponse,
	TemporaryPasswordResponse,
	CompanyScheduleClassDto,
	CompanyScheduleClassesDto
} from '../../src/lib/api/generated/openapi-zod';
import {
	CatalogueLeadDetailDto,
	ContactDetailDto,
	ContactUploadDto,
	DiscountRuleDto,
	EntitlementDto,
	TierDto,
	UnverifiedContactDto
} from '../../src/lib/api/generated/contract/platform';
import { DistributionRulesDto } from '../../src/lib/api/generated/contract/crm';
import { StockChangeDto } from '../../src/lib/api/generated/contract/schema/StockChangeDto';
import { StockCountDto } from '../../src/lib/api/generated/contract/schema/StockCountDto';
import { VerificationCallDto } from '../../src/lib/api/generated/contract/schema/VerificationCallDto';
import {
	HolidayDto,
	DayRegisterResponse,
	LeaveBalancesResponse,
	MonthRegisterResponse,
	WorkdayPolicyDto
} from '../../src/lib/api/generated/contract/people';
import { ReportTodayDto } from '../../src/lib/api/generated/contract/schema/ReportTodayDto';
import { TeamTodayResponse } from '../../src/lib/api/generated/contract/schema/TeamTodayResponse';
import {
	FAKE_NOW,
	fake,
	fakePage,
	fakeApproval,
	fakeEmailChangeRequest,
	fakeBankAccount,
	fakeDrugLicence,
	fakeCheque,
	fakeChequeLegal,
	fakeConsignmentNote,
	fakeCustomerAccount,
	fakeCustomerAccountRow,
	fakeReceipt,
	fakeReceiptRow,
	fakeWorkItem,
	fakeTaskCounts,
	fakeDepositSlip,
	fakeGstRate,
	fakeInboxRow,
	fakeAuditEvent,
	fakeInvoice,
	fakeLead,
	fakeReminder,
	fakeOpeningReceivable,
	fakeOpeningPayable,
	fakeOrder,
	fakeOrderLine,
	fakePerson,
	fakePlatformAccess,
	fakePlatformStats,
	fakePurchaseBill,
	fakePurchaseOrder,
	fakeQuotation,
	fakeReceivable,
	fakeRole,
	fakeCustomerCredits,
	fakeInvoiceRow
} from '../support/fake/playwright';
import {
	ActivityTargetsResponse,
	Growth,
	GrowthFigures,
	Leaderboard,
	MemberScorecard,
	Scorecards
} from '../../src/lib/api/generated/contract/analytics';

/** A v1 company workbook of suppliers and customers, built here (importer Task 19). */
/** A record that can take credit reads what was set against it and the party's credit: none, unless a test serves some. */
const noApplications = (base: 'orders' | 'purchase') => ({
	method: 'GET' as const,
	path: `/api/v1/${base}/credit-applications`,
	status: 200,
	body: { items: [], has_more: false }
});
const noCredit = (leadId: string) => ({
	method: 'GET' as const,
	path: `/api/v1/orders/customers/${leadId}/credits`,
	status: 200,
	body: fakeCustomerCredits({ credit_to_apply_paise: 0, credits: [] })
});

function companyWorkbook() {
	const wb = utils.book_new();
	utils.book_append_sheet(wb, utils.aoa_to_sheet([['Workbook version', 1]]), 'Read me');
	for (const [name, prefix] of [
		['Suppliers', 'S'],
		['Customers', 'C']
	] as const)
		utils.book_append_sheet(
			wb,
			utils.aoa_to_sheet([
				['Source key', 'Name', 'Old code'],
				[`${prefix}1`, 'Zen', 'z'],
				[`${prefix}2`, 'Om', 'o']
			]),
			name
		);
	return {
		name: 'company.xlsx',
		mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		buffer: write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
	};
}

/** The records the "record open" scans open (RW3-I6): Go answers, as the apps read them. */
const ALICE = fakeUserDto({
	membership_id: '00000000-0000-4000-8000-0000000003a1',
	first_name: 'Alice',
	last_name: 'Anderson',
	email: 'alice@acme.test',
	designation: 'Sales Lead'
});
const ROLE = fakeRole({
	id: '00000000-0000-4000-8000-0000000003c1',
	tenant_id: TEST_TENANT_ID,
	name: 'Area Sales Manager',
	hierarchy_level: 5,
	permissions: ['crm.leads.read', 'crm.leads.read_team', 'orders.orders.read']
});
const PERSON = fakePerson({
	id: '00000000-0000-4000-8000-0000000003d1',
	email: 'asha@acme.test',
	first_name: 'Asha',
	last_name: 'Rao'
});
/** The Companies app's read: `GET /platform/tenants`, a keyset page with the chips' counts. */
const COMPANIES = {
	method: 'GET' as const,
	path: '/api/v1/platform/tenants',
	status: 200,
	body: {
		tenants: [
			fakeTenantDto({ slug: 'platform', display_name: 'LeadKart Platform' }),
			fakeTenantDto({
				id: '00000000-0000-4000-8000-000000000020',
				slug: 'acme-pharma',
				display_name: 'Acme Pharma'
			})
		],
		has_more: false,
		status_counts: { active: 2, suspended: 0, pending: 0 }
	}
};

/**
 * Layer C of Session 0 — strict WCAG 2.2 AA enforcement on EVERY route.
 *
 * Strictness contract:
 *   - fails on `impact === 'critical'`  (was: failed already)
 *   - fails on `impact === 'serious'`   (was: failed already)
 *   - fails on `impact === 'moderate'`  (NEW — tightened from previous suite)
 *   - flags `impact === 'minor'` only as warnings (don't gate CI;
 *     reviewer adjusts copy/colour judgement-call)
 *
 * Scope:
 *   axe runs against the `<main>` landmark on signed-in routes so a
 *   page's findings are not mixed with the shell's; the shell chrome (the
 *   top bar and the dock) is scanned as itself by `shell chrome` below,
 *   in both dock positions (see SCHEMES).
 *
 *   Public routes (signin / forgot / reset / etc.) check the entire body
 *   because there's no shell to scope around.
 *
 * Coverage:
 *   - 7 unauthenticated routes, and the 3 legal pages
 *   - Home: the staff Home, the owner's campus (and widgets only) and the field rep's next visit
 *   - 9 settings routes
 *   - 3 operator routes (Companies with a company open, People with a search and a person open)
 *   - Team, Roles and the Hierarchy with a record open (every member tab, the permission grid, a level expanded)
 *   - 3 CRM list routes
 *   - 1 error route
 *   - 1 styleguide
 *
 * Industry refs: WCAG 2.2 AA conformance criteria (W3C), Deque axe-core
 * tag-set documentation, GOV.UK accessibility canon, Stripe's a11y CI gate.
 */

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

const BLOCKING_IMPACTS = new Set(['critical', 'serious', 'moderate']);

async function expectClean(page: Page, scope?: string): Promise<void> {
	// Hydrated, and no card still fading in (helpers/settle.ts says why).
	await settleForScan(page);
	// One <h1> per route (PageHeader / the auth form / RouteError), every state of the page.
	await expect(page.locator('h1')).toHaveCount(1);
	await expectNoBlocking(page, scope);
}

/** One axe scan (of `scope`, or the whole page) that must find nothing at a blocking impact. */
async function expectNoBlocking(page: Page, scope?: string): Promise<void> {
	let builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
	if (scope) builder = builder.include(scope);
	const { violations } = await builder.analyze();
	const blocking = violations.filter((v) => v.impact && BLOCKING_IMPACTS.has(v.impact));
	const where = blocking.length > 0 ? await sectionsOf(page, blocking) : [];
	expect(
		blocking,
		`${scope ?? 'page'} ${where.join(', ')}\n${JSON.stringify(blocking, null, 2)}`
	).toEqual([]);
}

type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

/**
 * The landmark each violating node sits in (the closest `section[aria-labelledby]`: on `/styleguide` that is the
 * catalogue section, so the one whole-page scan names the section a finding is in).
 */
async function sectionsOf(page: Page, violations: Violation[]): Promise<string[]> {
	const targets = violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')));
	return page.evaluate(
		(selectors) =>
			selectors.map(
				(s) =>
					document
						.querySelector(s)
						?.closest('section[aria-labelledby]')
						?.getAttribute('aria-labelledby') ?? '(no section)'
			),
		targets
	);
}

// Plan Task 17 + G9: every route is scanned in light and in dark, once with a non-default primary, and in Solid (light and dark).
// The `lk_ui` cookie makes the SERVER write the preferences onto <html>, as for a returning visitor.
const uiCookie = (
	mode: Preferences['mode'],
	palette: Preferences['palette'],
	transparency: Preferences['transparency'],
	dock: Preferences['dock']
) => encodePreferences({ ...DEFAULT_PREFERENCES, mode, palette, transparency, dock });
// plan G9: mode x transparency. Glass is the default level; Solid (`off`) is every fallback's look, so a pass there covers
// reduced transparency and increased contrast too (the same opaque tokens). Forced colours REPLACES the tokens with system
// colours, so Solid says nothing about it and axe is not run under it (contrast is the user agent's there);
// material-fallbacks.spec.ts asserts forced colours on computed styles instead (a 1px solid border, an opaque fill).
// The dock is the shell's one layout choice (spec 5): every route is scanned with the dock at the bottom (every
// scheme but one) and on the side (`side dock`, light and dark), so both positions are clean on every route.
const SCHEMES = [
	{ name: 'light', mode: 'light', palette: 'iris', transparency: 'glass', dock: 'bottom' },
	{ name: 'dark', mode: 'dark', palette: 'iris', transparency: 'glass', dock: 'bottom' },
	{
		name: 'emerald palette',
		mode: 'light',
		palette: 'emerald',
		transparency: 'glass',
		dock: 'bottom'
	},
	{ name: 'light solid', mode: 'light', palette: 'iris', transparency: 'off', dock: 'bottom' },
	{ name: 'dark solid', mode: 'dark', palette: 'iris', transparency: 'off', dock: 'bottom' },
	{ name: 'side dock', mode: 'light', palette: 'iris', transparency: 'glass', dock: 'side' },
	{ name: 'side dock dark', mode: 'dark', palette: 'coral', transparency: 'glass', dock: 'side' }
] as const;

for (const scheme of SCHEMES) {
	test.describe(`${scheme.name}`, () => {
		test.beforeEach(async ({ context }) => {
			await context.addCookies([
				{
					name: 'lk_ui',
					value: uiCookie(scheme.mode, scheme.palette, scheme.transparency, scheme.dock),
					url: appOrigin()
				}
			]);
		});

		defineSchemeSamples();
		if (scheme.name === 'light') defineRoutes();
	});
}

// Colour, material and dock vary by scheme; markup does not. So every scheme scans the catalogue, one
// Home and the shell, and every route is scanned once, in light.
function defineSchemeSamples() {
	test.describe('@a11y every scheme', () => {
		test.beforeEach(async () => {
			await resetMock();
		});

		test('signin', async ({ page }) => {
			await page.goto('/signin');
			await expectClean(page);
		});

		// the whole catalogue in one scan; a finding names the catalogue section it is in
		test('styleguide', async ({ page }) => {
			await page.goto('/styleguide');
			await expectClean(page);
		});

		test("tenant-admin Home (the owner's campus)", async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['tenant.admin']
			});
			await page.goto('/home');
			await expectClean(page, 'main');
		});

		// the chrome the dock and the bar make (the routes above are scoped to <main>): the bar, the dock and the
		// tab bar are scanned as themselves, in whichever dock position this scheme has
		test('shell chrome: the top bar and the dock (or the tab bar on a phone)', async ({ page }) => {
			await signInAsTier(page, { tier: 'platform-super', is_super_user: true });
			await page.goto('/home');
			await settleForScan(page);
			await expect(page.locator('[data-shell="dock"] nav')).toBeVisible();
			for (const scope of ['[data-shell="topbar"]', '[data-shell="dock"]'])
				await expectNoBlocking(page, scope);
		});

		// the bell's glass overlay is portaled out of the top bar: scanned as itself, open, with unread and read notices
		test('shell chrome: the inbox overlay, open', async ({ page }) => {
			await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
			await page.waitForLoadState('networkidle');
			await registerMocks([
				unreadCount(2),
				inboxPage(
					[
						notice(1, { category: 'lead_assigned', title: 'A new lead was assigned to you' }),
						notice(2, { category: 'stock_expiring', title: 'Expiry alert: PCM-500' }),
						notice(3, { category: 'order_confirmed', title: 'Order confirmed', state: 'read' })
					],
					{ nextCursor: 'c2' }
				),
				inboxPage([notice(4, { title: 'An older notice', created_at: ago(72), state: 'read' })], {
					cursor: 'c2'
				})
			]);
			await page.goto('/home');
			await settleForScan(page);
			await page.getByRole('button', { name: /^Notifications/ }).click();
			const overlay = page.getByRole('dialog', { name: 'Notifications' });
			await expect(overlay.getByRole('listitem')).toHaveCount(4);
			await settleForScan(page);
			await expectNoBlocking(page, '[role="dialog"][aria-label="Notifications"]');
		});

		test('the inbox body in the catalogue: every state', async ({ page }) => {
			for (const state of ['ready', 'more', 'empty', 'pending', 'error']) {
				await page.goto(`/styleguide/shell?inbox=${state}`);
				await settleForScan(page);
				await expect(page.locator('[data-fixture="inbox"]')).toBeVisible();
				await expectNoBlocking(page, '[data-fixture="inbox"]');
			}
		});
	});
}

function defineRoutes() {
	test.describe('@a11y unauthenticated routes', () => {
		test.beforeEach(async () => {
			await resetMock();
		});

		// the second step of a sign-in: a challenge parked, as the password step leaves it
		for (const path of ['/signin/verify', '/signin/setup']) {
			test(path, async ({ page, context }) => {
				await parkMfaChallenge(context);
				await page.goto(path);
				await expectClean(page);
			});
		}

		// the legal pages ((public): anyone may read them, signed in or not)
		for (const path of ['/privacy', '/terms', '/grievance']) {
			test(`legal ${path}`, async ({ page }) => {
				await page.goto(path);
				await expectClean(page);
			});
		}

		// ADR 0079: the company picker after the password (a choice parked, two companies)
		test('choose-company', async ({ page, context }) => {
			await parkCompanyChoice(context);
			await page.goto('/choose-company');
			await expectClean(page);
		});

		test('404 unknown route', async ({ page }) => {
			await page.goto('/this-route-does-not-exist');
			await expectClean(page);
		});
	});

	test.describe('@a11y Home variants', () => {
		test.beforeEach(async () => {
			await resetMock();
		});

		test('platform-super Home', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'platform-super',
				is_super_user: true,
				permissions: ['platform.stats.view']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/platform/stats',
					status: 200,
					body: fakePlatformStats()
				}
			]);
			await page.goto('/home');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('Complete your data (/home/complete-your-data), with gaps in every section', async ({
			page
		}) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['tenant.admin']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/data-completeness',
					status: 200,
					body: DATA_GAPS
				}
			]);
			await page.goto('/home/complete-your-data');
			await expect(page.getByRole('region', { name: 'Your records' })).toBeVisible();
			await expectClean(page, 'main');
		});

		test("tenant-admin Home with the Today list open in its sheet ('N more to do')", async ({
			page
		}) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['tenant.admin']
			});
			await page.goto('/home');
			await page.getByRole('button', { name: /more to do/ }).click();
			await expect(page.getByRole('dialog', { name: 'To do today' })).toBeVisible();
			await expectClean(page, '[role="dialog"]');
		});

		test('tenant-user Home (the field rep)', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['crm.leads.read', 'orders.orders.read']
			});
			await page.goto('/home');
			// what Go sends a field rep now (no route widget: Go does not build one, see tests/support/home-fixtures.ts)
			await expect(page.locator('[data-widget="next_visit"]')).toBeVisible();
			// the reminders card reads its own list: scan it with its rows in
			await expect(page.locator('[data-widget="my_reminders"]')).toContainText('Callback');
			await expectClean(page, 'main');
			// RR2-M7: the "View all" links of one Home are told apart in a link list (each names its card)
			const viewAll = page.locator('main a', { hasText: /^\s*View all/ });
			await expect(viewAll).not.toHaveCount(0);
			const names = await viewAll.evaluateAll((links) =>
				links.map((a) => a.getAttribute('aria-label') ?? a.textContent?.trim() ?? '')
			);
			expect(names.length).toBeGreaterThan(1);
			expect(new Set(names).size, names.join(' | ')).toBe(names.length);
		});

		test('Home with widgets only', async ({ page }) => {
			await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
			await page.goto('/home');
			await page.getByRole('radio', { name: 'Widgets only' }).click();
			await expect(page.locator('[data-widget="campus"]')).toHaveCount(0);
			await expectClean(page, 'main');
		});
	});

	const TENANT_ADMIN: SignInOpts = {
		tier: 'tenant-admin',
		permissions: [
			'tenant.admin',
			'tenant.profile.update',
			'identity.users.view',
			'identity.roles.view'
		]
	};
	// the workbook kinds' importer: each app's read and import permissions
	const WORKBOOK_IMPORTER = [
		...(TENANT_ADMIN.permissions ?? []),
		'purchase.suppliers.read',
		'purchase.suppliers.import',
		'inventory.catalog.read',
		'inventory.catalog.import',
		'orders.payments.read',
		'crm.customers.import',
		'orders.customers.import'
	];

	test.describe('@a11y settings routes', () => {
		test.beforeEach(async () => {
			await resetMock();
		});

		test('account/profile', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await page.goto('/settings/account/profile');
			await expectClean(page, 'main');
		});

		test('account/security', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await page.goto('/settings/account/security');
			await expectClean(page, 'main');
		});

		// ADR 0078: the waiting request, then the sheet that asks for a change
		test('account/security — an email change request waits and the request sheet opens', async ({
			page
		}) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/email-change-requests',
					status: 200,
					body: { requests: [fakeEmailChangeRequest({ state: 'pending' })], has_more: false }
				}
			]);
			await page.goto('/settings/account/security');
			await expect(page.getByTestId('email-change-pending')).toBeVisible();
			await expectClean(page, 'main');
			await page.getByRole('button', { name: 'Replace request' }).click();
			await expect(page.getByRole('dialog')).toBeVisible();
			await expectClean(page);
		});

		test('account/sessions', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await page.goto('/settings/account/sessions');
			await expectClean(page, 'main');
		});

		test('tenant/profile', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				}
			]);
			await page.goto('/settings/tenant/profile');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		// importer Task 19: the company's way into Import a workbook, in the settings header
		test('tenant/profile — with Import a workbook', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				rank: 10,
				permissions: ['identity.tenants.view', 'purchase.suppliers.import']
			});
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				}
			]);
			await page.goto('/settings/tenant/profile');
			await page.waitForLoadState('networkidle');
			await expect(page.getByRole('link', { name: 'Import a workbook' })).toBeVisible();
			await expectClean(page, 'main');
		});

		test('tenant/statutory', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				}
			]);
			await page.goto('/settings/tenant/statutory');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('tenant/contact', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				}
			]);
			await page.goto('/settings/tenant/contact');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('tenant/preferences', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				}
			]);
			await page.goto('/settings/tenant/preferences');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('users — populated', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/users',
					status: 200,
					body: {
						users: [
							fakeUserDto({
								first_name: 'Alice',
								last_name: 'Anderson',
								email: 'alice@acme.test',
								designation: 'Sales Lead'
							})
						],
						has_more: false
					}
				},
				{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [], has_more: false } }
			]);
			await page.goto('/settings/users');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		// Plan 2 web Task 12: the team import, at Upload and at Review (every row dry-run ready)
		test('users import — Upload and Review', async ({ page }) => {
			await signInAsTier(page, {
				...TENANT_ADMIN,
				permissions: [...(TENANT_ADMIN.permissions ?? []), 'identity.users.import']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/roles',
					status: 200,
					body: { roles: [ROLE], has_more: false }
				},
				{
					method: 'GET',
					path: '/api/v1/imports',
					status: 200,
					body: { imports: [], has_more: false }
				},
				{
					method: 'POST',
					path: '/api/v1/users/bulk',
					status: 200,
					headers: { 'cache-control': 'no-store' },
					body: {
						results: [0, 1].map((index) => fake(BulkImportRowResult, { index, ok: true }))
					}
				}
			]);
			await page.goto('/settings/users/import');
			await expectClean(page, 'main');

			const csv = [
				'First name,Last name,Email,Role,Reports to (email),Mobile',
				`Meera,Sharma,meera@acme.test,${ROLE.name},,`,
				`Arjun,Patel,arjun@acme.test,${ROLE.name},meera@acme.test,98765 00001`
			].join('\n');
			await page
				.locator('input[type="file"]')
				.setInputFiles({ name: 'team.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
			await page.getByRole('button', { name: 'Check rows' }).click();
			await expect(page.getByRole('button', { name: 'Approve 2' })).toBeEnabled();
			await expectClean(page, 'main');
		});

		// importer Task 18: each workbook kind's import page at Upload
		for (const path of [
			'/purchase/import/suppliers',
			'/inventory/import/medicines',
			'/inventory/import/batches',
			'/payments/import/customers',
			'/payments/import/open-bills'
		])
			test(`workbook import ${path} — Upload`, async ({ page }) => {
				await signInAsTier(page, { ...TENANT_ADMIN, permissions: WORKBOOK_IMPORTER });
				await registerMocks([
					{
						method: 'GET',
						path: '/api/v1/imports',
						status: 200,
						body: { imports: [], has_more: false }
					}
				]);
				await page.goto(path);
				await expectClean(page, 'main');
			});

		// importer Task 18: a workbook kind at Review and Done, every row state on screen
		test('workbook import batches — Review and Done', async ({ page }) => {
			await signInAsTier(page, { ...TENANT_ADMIN, permissions: WORKBOOK_IMPORTER });
			const states = ['created', 'incomplete', 'already_there', 'to_fix'] as const;
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/imports',
					status: 200,
					body: { imports: [], has_more: false }
				},
				{
					method: 'POST',
					path: '/api/v1/inventory/batches/bulk',
					status: 200,
					headers: { 'cache-control': 'no-store' },
					echo: ['import_id'],
					body: {
						import_id: '00000000-0000-4000-8000-00000000f001',
						results: states.map((state, index) =>
							fake(BulkLandedRow, {
								index,
								source_key: `B${index}`,
								state,
								missing_fields:
									state === 'incomplete' ? [{ field: 'expiry_date', blocks: [] }] : [],
								reasons: state === 'to_fix' ? [{ code: 'required', field: 'product_key' }] : [],
								notes: []
							})
						)
					}
				}
			]);
			await page.goto('/inventory/import/batches');
			const csv = [
				'Source key,Product key,Batch number',
				'B0,P1,A1',
				'B1,P1,A2',
				'B2,P1,A3',
				'B3,,A4'
			].join('\n');
			await page
				.locator('input[type="file"]')
				.setInputFiles({ name: 'batches.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
			await expect(page.getByRole('button', { name: 'Approve 4' })).toBeEnabled();
			await expectClean(page, 'main');
			await page.getByRole('button', { name: 'Approve 4' }).click();
			await expect(page.getByRole('link', { name: 'Open the Stock Import inbox' })).toBeVisible();
			await expectClean(page, 'main');
		});

		// importer Task 19: the company workbook import at Upload, Review and Done
		test('company workbook import — Upload, Review and Done', async ({ page }) => {
			await signInAsTier(page, { ...TENANT_ADMIN, permissions: WORKBOOK_IMPORTER });
			await registerMocks(
				[
					'/api/v1/purchase/suppliers/bulk',
					'/api/v1/crm/customers/bulk',
					'/api/v1/orders/customer-accounts/bulk'
				].map((path) => ({
					method: 'POST' as const,
					path,
					status: 200,
					headers: { 'cache-control': 'no-store' },
					echo: ['import_id'],
					body: {
						import_id: '00000000-0000-4000-8000-00000000f001',
						results: [0, 1].map((index) =>
							fake(BulkLandedRow, {
								index,
								source_key: `K${index}`,
								state: index === 1 ? 'to_fix' : 'created',
								...(index === 1 ? { id: undefined } : {}),
								missing_fields: [],
								reasons: index === 1 ? [{ code: 'required', field: 'name' }] : [],
								notes: []
							})
						)
					}
				}))
			);
			await page.goto('/settings/import');
			await expectClean(page, 'main');
			await page.locator('input[type="file"]').setInputFiles(companyWorkbook());
			await expect(page.getByRole('button', { name: 'Import', exact: true })).toBeEnabled();
			await expectClean(page, 'main');
			await page.getByRole('button', { name: 'Import', exact: true }).click();
			await expect(page.getByRole('button', { name: 'Download the result' })).toBeVisible();
			await expectClean(page, 'main');
		});

		// the nine routes the gate once missed (roadmap quality row 47)
		test('account/activity', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/auth/me/activity',
					status: 200,
					body: {
						events: [fakeAuditEvent({ action: 'auth.password.change' })],
						has_more: false,
						sort: 'created:desc'
					}
				}
			]);
			await page.goto('/settings/account/activity');
			await expect(page.getByText('auth.password.change').first()).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('tenant/activity', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}/audit/events`,
					status: 200,
					body: {
						events: [
							fakeAuditEvent({ action: 'identity.user.deactivate', tenant_id: TEST_TENANT_ID })
						],
						has_more: false,
						sort: 'created:desc'
					}
				},
				{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
			]);
			await page.goto('/settings/tenant/activity');
			await expect(page.getByText('identity.user.deactivate').first()).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('tenant/rules (Business rules)', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				},
				{
					method: 'GET',
					path: '/api/v1/company/commerce-settings',
					status: 200,
					body: settingsFixture()
				}
			]);
			await page.goto('/settings/tenant/rules');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('tenant/documents (Documents)', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				},
				{
					method: 'GET',
					path: '/api/v1/company/document-settings',
					status: 200,
					body: documentSettingsFixture()
				},
				{
					method: 'GET',
					path: '/api/v1/company/bank-accounts',
					status: 200,
					body: { items: [], has_more: false }
				}
			]);
			await page.goto('/settings/tenant/documents');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('tenant/security', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				}
			]);
			await page.goto('/settings/tenant/security');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('roles/new', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/roles',
					status: 200,
					body: { roles: [], has_more: false, status_counts: { active: 0, inactive: 0 } }
				}
			]);
			await page.goto('/settings/roles/new');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('operator audit (platform access trail)', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'platform-super',
				is_super_user: true,
				permissions: ['platform.audit.view']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/platform/audit/access',
					status: 200,
					body: {
						entries: [fakePlatformAccess({ reason: 'Support ticket 4411' })],
						has_more: false
					}
				}
			]);
			await page.goto('/operator/audit');
			await expect(page.getByText('Support ticket 4411').first()).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('operator email changes', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'platform-super',
				is_super_user: true,
				permissions: ['platform.users.view', 'platform.users.manage']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/platform/email-change-requests',
					status: 200,
					body: {
						requests: [fakeEmailChangeRequest({ state: 'pending', approver: 'platform' })],
						has_more: false
					}
				}
			]);
			await page.goto('/operator/email-change-requests');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('must-change-password', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await page.goto('/must-change-password');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments import inbox — nothing to fix', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				rank: 10,
				permissions: ['orders.payments.read', 'orders.customers.import']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/imports/inbox',
					status: 200,
					body: { items: [], has_more: false }
				}
			]);
			await page.goto('/payments/import-inbox');
			await expect(page.getByTestId('import-inbox-list')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('marketplace — storefront with a lead open', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['marketplace.leads.browse', 'marketplace.wallet.read']
			});
			const id = '00000000-0000-4000-8000-000000000701';
			const card = fake(MarketplaceLeadDto, { id, masked_name: 'R*** P***', exclusive: false });
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/marketplace/leads',
					status: 200,
					body: {
						items: [card],
						has_more: false,
						sort: 'last_verified_at:desc',
						account_block: null
					}
				},
				{
					method: 'GET',
					path: `/api/v1/marketplace/leads/${id}`,
					status: 200,
					body: fake(MarketplaceLeadDetailDto, { ...card, owned: false, purchase: null })
				},
				{
					method: 'GET',
					path: '/api/v1/lead-wallet',
					status: 200,
					body: fake(LeadWalletResponse, { mode: 'complimentary', block: null })
				}
			]);
			await page.goto(`/marketplace/browse/${id}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('leads import — Upload', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['tenant.admin', 'crm.leads.read', 'crm.leads.import']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/imports',
					status: 200,
					body: { imports: [], has_more: false }
				}
			]);
			await page.goto('/leads/import');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('leads import inbox — nothing to fix', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				rank: 10,
				permissions: ['crm.leads.read', 'crm.leads.import']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/imports/inbox',
					status: 200,
					body: { items: [], has_more: false }
				}
			]);
			await page.goto('/leads/import-inbox');
			await expect(page.getByTestId('import-inbox-list')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('roles — empty', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [], has_more: false } }
			]);
			await page.goto('/settings/roles');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('team holidays and workday rules', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['people.configure']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/people/leave-types',
					status: 200,
					body: { items: [], has_more: false }
				},
				{
					method: 'GET',
					path: '/api/v1/people/holidays',
					status: 200,
					body: {
						items: [
							fake(HolidayDto, {
								on_date: '2026-01-26',
								name: 'Republic Day',
								kind: 'public',
								active: true
							})
						],
						has_more: false
					}
				},
				{
					method: 'GET',
					path: '/api/v1/people/workday-rules',
					status: 200,
					body: fake(WorkdayPolicyDto, {
						work_start_minute: 570,
						late_grace_minutes: 15,
						half_day_min_minutes: 240,
						full_day_min_minutes: 480,
						weekly_off_weekdays: [0],
						saturday_off_weeks: [2, 4],
						leave_year_start_month: 4,
						version: 0
					})
				}
			]);
			await page.goto('/team/holidays');
			await expect(page.getByText('Republic Day')).toBeVisible();
			await expectClean(page, 'main');
			await page.goto('/team/settings');
			await expect(page.getByRole('heading', { name: 'Workday rules' }).first()).toBeVisible();
			await expectClean(page, 'main');
		});

		test('team attendance and leave', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: [
					'people.attendance.record',
					'people.attendance.manage',
					'people.attendance.read_all',
					'people.leave.apply',
					'people.leave.approve_all',
					'people.leave.read_all',
					'people.configure'
				]
			});
			const empty = { items: [], has_more: false };
			await registerMocks(
				(
					[
						['attendance-corrections', empty],
						['attendance-registers', fake(DayRegisterResponse, empty)],
						['attendance-month-summaries', fake(MonthRegisterResponse, empty)],
						['sign-ins', empty],
						['leave-requests', empty],
						['leave-types', empty],
						['leave-balances', fake(LeaveBalancesResponse, { types: [], balances: [] })],
						['leave-balance-registers', { ...empty, year: 2026, types: [] }]
					] as const
				).map(([name, body]) => ({
					method: 'GET' as const,
					path: `/api/v1/people/${name}`,
					status: 200,
					body
				}))
			);
			for (const [route, heading] of [
				['/team/attendance/month', /attendance/i],
				['/team/attendance/register', /register/i],
				['/team/attendance/corrections', /corrections/i],
				['/team/attendance/sign-ins', /sign-in/i],
				['/team/leave', /leave/i],
				['/team/leave/balances', /balances/i]
			] as const) {
				await page.goto(route);
				await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
				await expectClean(page, 'main');
			}
		});

		test('team day, reports, reviews and recurring tasks', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: [
					'people.reports.submit',
					'people.reports.review',
					'people.reports.read_all',
					'people.reports.export',
					'tasks.read',
					'tasks.write'
				]
			});
			const empty = { items: [], has_more: false };
			await registerMocks(
				(
					[
						['people/daily-reports', empty],
						['people/daily-reports/today', fake(ReportTodayDto)],
						['people/reviews', empty],
						['people/reviews/board', { ...empty, month: '2026-03' }],
						['people/team-today', fake(TeamTodayResponse, empty)],
						['tasks/series', { ...empty, sort: 'next:asc' }]
					] as const
				).map(([path, body]) => ({
					method: 'GET' as const,
					path: `/api/v1/${path}`,
					status: 200,
					body
				}))
			);
			for (const [route, heading] of [
				['/team/daily-reports', /daily reports/i],
				['/team/reviews', /reviews/i],
				['/team/today', /team today/i],
				['/tasks/series', /recurring|series/i]
			] as const) {
				await page.goto(route);
				await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
				await expectClean(page, 'main');
			}
		});

		test('users — a member open, every tab', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/users',
					status: 200,
					body: {
						users: [ALICE],
						has_more: false,
						status_counts: { active: 1, inactive: 0, left: 0 }
					}
				},
				{ method: 'GET', path: `/api/v1/users/${ALICE.membership_id}`, status: 200, body: ALICE },
				{
					method: 'GET',
					path: `/api/v1/users/${ALICE.membership_id}/reporting-history`,
					status: 200,
					body: { changes: [], has_more: false }
				},
				{
					method: 'GET',
					path: '/api/v1/roles',
					status: 200,
					body: { roles: [ROLE], has_more: false }
				}
			]);
			await page.goto('/settings/users');
			await page.getByRole('button', { name: /Alice Anderson/ }).click();
			const detail = page.getByTestId('member-detail');
			await expect(detail).toBeVisible();
			for (const tab of ['Profile', 'Roles & permissions', 'Reports']) {
				await detail.getByRole('tab', { name: tab }).click();
				await expectClean(page, 'main');
			}
		});

		// ADR 0078: the two credential dialogs of a member, and the one-time password once it replaces the form
		test('users — a member open, change email, reset password and the shown password', async ({
			page
		}) => {
			await signInAsTier(page, {
				...TENANT_ADMIN,
				permissions: [...(TENANT_ADMIN.permissions ?? []), 'identity.users.update']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/users',
					status: 200,
					body: {
						users: [ALICE],
						has_more: false,
						status_counts: { active: 1, inactive: 0, left: 0 }
					}
				},
				{ method: 'GET', path: `/api/v1/users/${ALICE.membership_id}`, status: 200, body: ALICE },
				{
					method: 'GET',
					path: `/api/v1/users/${ALICE.membership_id}/reporting-history`,
					status: 200,
					body: { changes: [], has_more: false }
				},
				{
					method: 'GET',
					path: '/api/v1/roles',
					status: 200,
					body: { roles: [ROLE], has_more: false }
				},
				{
					method: 'POST',
					path: `/api/v1/users/${ALICE.membership_id}/password-resets`,
					status: 201,
					body: fake(TemporaryPasswordResponse, { temporary_password: 'Brisk-Maple-Quartz-4821' }),
					headers: { 'cache-control': 'no-store' }
				}
			]);
			await page.goto('/settings/users');
			await page.getByRole('button', { name: /Alice Anderson/ }).click();
			const detail = page.getByTestId('member-detail');
			await expect(detail).toBeVisible();

			await detail.getByRole('button', { name: 'Change email' }).click();
			await expect(page.getByRole('dialog')).toBeVisible();
			await expectClean(page);
			await page.keyboard.press('Escape');
			await expect(page.getByRole('dialog')).toHaveCount(0);

			await detail.getByRole('button', { name: 'Reset password' }).click();
			await expect(page.getByRole('dialog')).toBeVisible();
			await expectClean(page);
			await page.getByRole('dialog').getByRole('button', { name: 'Reset password' }).click();
			await expect(page.getByTestId('temporary-password')).toHaveText('Brisk-Maple-Quartz-4821');
			await expectClean(page);
		});

		// re-review 2: a leaver's Reactivate opens the same dialog, which then shows the fresh temporary password
		test('users — a leaver open, the reactivate dialog and the shown password', async ({
			page
		}) => {
			const leaver = { ...ALICE, status: 'left' as const };
			await signInAsTier(page, {
				...TENANT_ADMIN,
				permissions: [
					...(TENANT_ADMIN.permissions ?? []),
					'identity.users.update',
					'identity.users.reactivate'
				]
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/users',
					status: 200,
					body: {
						users: [leaver],
						has_more: false,
						status_counts: { active: 0, inactive: 0, left: 1 }
					}
				},
				{ method: 'GET', path: `/api/v1/users/${leaver.membership_id}`, status: 200, body: leaver },
				{
					method: 'GET',
					path: `/api/v1/users/${leaver.membership_id}/reporting-history`,
					status: 200,
					body: { changes: [], has_more: false }
				},
				{
					method: 'GET',
					path: '/api/v1/roles',
					status: 200,
					body: { roles: [ROLE], has_more: false }
				},
				{
					method: 'POST',
					path: `/api/v1/users/${leaver.membership_id}/reactivate`,
					status: 201,
					body: fake(ReactivateUserResponse, { temporary_password: 'Calm-Otter-Quartz-7305' }),
					headers: { 'cache-control': 'no-store' }
				}
			]);
			await page.goto('/settings/users?status=left');
			await page.getByRole('button', { name: /Alice Anderson/ }).click();
			const detail = page.getByTestId('member-detail');
			await expect(detail).toBeVisible();

			await detail.getByRole('button', { name: 'Reactivate' }).click();
			await expect(page.getByRole('dialog')).toBeVisible();
			await expectClean(page);
			await page.getByRole('dialog').getByRole('button', { name: 'Reactivate' }).click();
			await expect(page.getByTestId('temporary-password')).toHaveText('Calm-Otter-Quartz-7305');
			await expectClean(page);
		});

		test('roles — a role open, the permission grid', async ({ page }) => {
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/roles',
					status: 200,
					body: { roles: [ROLE], has_more: false, status_counts: { active: 1, inactive: 0 } }
				},
				{ method: 'GET', path: `/api/v1/roles/${ROLE.id}`, status: 200, body: ROLE }
			]);
			await page.goto(`/settings/roles/${ROLE.id}?tab=permissions`);
			await expect(page.getByTestId('role-detail')).toBeVisible();
			await expectClean(page, 'main');
		});

		test('hierarchy — one level expanded', async ({ page }) => {
			const boss = fakeUserDto({
				membership_id: '00000000-0000-4000-8000-0000000003b1',
				first_name: 'Bina',
				last_name: 'Boss',
				email: 'bina@acme.test'
			});
			await signInAsTier(page, TENANT_ADMIN);
			await registerMocks([
				{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [], has_more: false } },
				{
					method: 'GET',
					path: '/api/v1/users',
					query: { manager: 'none' },
					status: 200,
					body: { users: [boss], has_more: false }
				},
				NO_LEAVER_REPORTS,
				{
					method: 'GET',
					path: '/api/v1/users',
					query: { reports_to: boss.membership_id },
					status: 200,
					body: { users: [{ ...ALICE, reports_to: boss.membership_id }], has_more: false }
				}
			]);
			await page.goto('/settings/users/hierarchy');
			await page.getByRole('button', { name: /Show the reports of Bina Boss/ }).click();
			await expect(page.getByTestId('org-tree')).toContainText('Alice Anderson');
			await expectClean(page, 'main');
		});
	});

	test.describe('@a11y operator routes', () => {
		test.beforeEach(async () => {
			await resetMock();
		});

		test('tenants list', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'platform-super',
				is_super_user: true,
				permissions: ['platform.tenants.view']
			});
			// the list the Companies app reads (Go's keyset page with the chips' counts), not an error state
			await registerMocks([COMPANIES]);
			await page.goto('/operator/tenants');
			await expect(page.getByTestId('companies-list')).toContainText('Acme Pharma');
			await expectClean(page, 'main');
		});

		test('tenants list — a company open', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'platform-super',
				is_super_user: true,
				permissions: ['platform.tenants.view', 'platform.impersonation.manage']
			});
			await registerMocks([COMPANIES]);
			await page.goto('/operator/tenants');
			await page
				.getByTestId('companies-list')
				.getByRole('button', { name: /Acme Pharma/ })
				.click();
			await expect(page.getByTestId('company-detail')).toBeVisible();
			await expectClean(page, 'main');
		});

		test('persons directory — a search and a person open', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'platform-super',
				is_super_user: true,
				permissions: ['platform.users.view', 'platform.users.manage']
			});
			// People asks nothing under 2 characters: the scan types a search Go answers (`GET /search`)
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/search',
					status: 200,
					body: fake(SearchResponse, { persons: [PERSON], tenants: [], has_partial: false })
				},
				{ method: 'GET', path: `/api/v1/platform/persons/${PERSON.id}`, status: 200, body: PERSON },
				{
					method: 'GET',
					path: `/api/v1/platform/persons/${PERSON.id}/memberships`,
					status: 200,
					body: { memberships: [], has_more: false }
				},
				COMPANIES
			]);
			await page.goto('/operator/persons');
			await page.getByRole('searchbox', { name: /search people/i }).fill('asha');
			await expect(page.getByTestId('people-list')).toContainText('Asha Rao');
			await expectClean(page, 'main');
			await page.getByRole('button', { name: /Asha Rao/ }).click();
			await expect(page.getByTestId('person-detail')).toBeVisible();
			await expectClean(page, 'main');
		});

		test('persons directory — the staff email-change queue and the reset-password dialog', async ({
			page
		}) => {
			await signInAsTier(page, {
				tier: 'platform-super',
				is_super_user: true,
				permissions: ['platform.users.view', 'platform.users.manage']
			});
			const request = fakeEmailChangeRequest({ state: 'pending', approver: 'platform' });
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/platform/email-change-requests',
					status: 200,
					body: { requests: [request], has_more: false }
				},
				{
					method: 'GET',
					path: '/api/v1/search',
					status: 200,
					body: fake(SearchResponse, { persons: [PERSON], tenants: [], has_partial: false })
				},
				{ method: 'GET', path: `/api/v1/platform/persons/${PERSON.id}`, status: 200, body: PERSON },
				{
					method: 'GET',
					path: `/api/v1/platform/persons/${PERSON.id}/memberships`,
					status: 200,
					// the reset lists the current companies, and is held without one (T15 fix round 1)
					body: {
						memberships: [
							fakeUserDto({
								person_id: PERSON.id,
								status: 'active',
								tenant_display_name: 'Acme Pharma'
							})
						],
						has_more: false
					}
				}
			]);
			await page.goto('/operator/persons');
			const views = page.getByRole('navigation', { name: 'People views' });
			await views.getByRole('link', { name: 'Email changes' }).click();
			await expect(page.getByTestId('staff-email-changes-list')).toContainText(request.new_email);
			// a string name matches as text, so the address's dots are not wildcards
			await page.getByRole('link', { name: request.new_email }).click();
			await expect(page.getByTestId('email-change-detail')).toBeVisible();
			await expectClean(page, 'main');
			await views.getByRole('link', { name: 'People' }).click();
			await page.waitForURL(/\/operator\/persons$/);
			await page.getByRole('searchbox', { name: /search people/i }).fill('asha');
			await page.getByRole('button', { name: /Asha Rao/ }).click();
			await page.getByRole('button', { name: 'Reset password' }).click();
			await expect(page.getByRole('dialog')).toBeVisible();
			await expectClean(page);
		});

		// the scope tree's header is the tenant-context banner (the company's name is its <h1>), so the scan takes
		// the banner and main together: every section, one sheet with the sections as its nav pane
		test('company scope tree — every section', async ({ page, context }) => {
			const scheme = (await context.cookies()).find((c) => c.name === 'lk_ui');
			await enterAcme(page, {}, 1280);
			// entering sets its own look cookie: the scheme under scan is put back for the section pages
			if (scheme)
				await context.addCookies([{ name: 'lk_ui', value: scheme.value, url: appOrigin() }]);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/company/commerce-settings',
					status: 200,
					body: settingsFixture()
				},
				{
					method: 'GET',
					path: '/api/v1/company/document-settings',
					status: 200,
					body: documentSettingsFixture()
				},
				{
					method: 'GET',
					path: '/api/v1/company/bank-accounts',
					status: 200,
					body: { items: [], has_more: false }
				}
			]);
			for (const section of ['profile', 'members', 'roles', 'activity', 'settings']) {
				await page.goto(`/operator/scope/${section}`);
				await expect(
					page.getByRole('navigation', { name: 'Tenant sections' }).locator('[aria-current="page"]')
				).toHaveAttribute('href', `/operator/scope/${section}`);
				await expectClean(page, '[data-shell="screen"]');
			}
		});

		// Plan 2 web Task 12: the operator's team import inside the company's scope, at Upload
		test('company scope — team import', async ({ page }) => {
			await enterAcme(page, {}, 1280);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/roles',
					status: 200,
					body: { roles: [ROLE], has_more: false }
				},
				{
					method: 'GET',
					path: '/api/v1/imports',
					status: 200,
					body: { imports: [], has_more: false }
				}
			]);
			await page.goto('/operator/scope/members/import');
			await expect(page.getByRole('region', { name: 'Import team' })).toBeVisible();
			await expectClean(page, '[data-shell="screen"]');
		});

		// Impersonating: the company's Home under the banner the held session's capabilities carry
		test('impersonation session — the banner on the company Home', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				impersonation: {
					session_id: '00000000-0000-4000-8000-000000000102',
					tenant_display_name: 'Beta Meds'
				}
			});
			await expect(page.getByRole('region', { name: 'Impersonation session' })).toBeVisible();
			// the whole page: the banner sits above the screen, in the shell's banner row
			await expectClean(page);
		});
	});

	test.describe('@a11y CRM list routes', () => {
		test.beforeEach(async () => {
			await resetMock();
		});

		const TENANT_CRM: SignInOpts = {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'crm.leads.view', 'crm.orders.view', 'inventory.products.view']
		};

		test('leads — empty', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/crm/leads',
					status: 200,
					body: { items: [], has_more: false, sort: 'created:desc' }
				}
			]);
			await page.goto('/leads');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('leads — the company call list', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/crm/calls',
					status: 200,
					body: {
						items: [
							{
								...fake(VerificationCallDto),
								lead_id: RECORD(2),
								lead_name: 'Acme Pharma',
								logged_by_name: 'Anita Sharma'
							}
						],
						has_more: false,
						next_cursor: ''
					}
				}
			]);
			await page.goto('/leads/calls');
			await expect(page.getByRole('link', { name: /Acme Pharma/ })).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('leads — with a lead open', async ({ page }) => {
			const id = '00000000-0000-4000-8000-0000000007aa';
			const lead = fakeLead({
				id,
				stage: 'contacted',
				city: 'Indore',
				pincode: '452001',
				has_drug_licence: true,
				has_gst: true
			});
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/crm/leads',
					status: 200,
					body: { items: [lead], has_more: false, sort: 'created:desc' }
				},
				{ method: 'GET', path: `/api/v1/crm/leads/${id}`, status: 200, body: lead },
				{
					method: 'GET',
					path: `/api/v1/crm/leads/${id}/calls`,
					status: 200,
					body: { items: [], has_more: false }
				}
			]);
			await page.goto(`/leads/all/${id}`);
			await expect(page.getByTestId('lead-detail')).toBeVisible();
			await expectClean(page, 'main');
		});

		test('leads — bulk bar showing', async ({ page }) => {
			const items = [1, 2, 3, 4].map((n) =>
				fakeLead({ contact_name: `Lead number ${n}`, stage: 'new' })
			);
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/crm/leads',
					status: 200,
					body: { items, has_more: false, sort: 'created:desc' }
				},
				{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
			]);
			await page.goto('/leads/all');
			await page.waitForSelector('html[data-hydrated="true"]');
			const boxes = page.getByRole('checkbox', { name: /Lead number [12]\b/ });
			await boxes.nth(0).check();
			await boxes.nth(1).check();
			await expect(page.locator('[data-slot="bulk-bar"]')).toBeVisible();
			await expectClean(page, 'main');
		});

		test('follow-ups — with a lead open', async ({ page }) => {
			const id = '00000000-0000-4000-8000-0000000007ab';
			const lead = fakeLead({ id, stage: 'contacted', city: 'Indore', pincode: '452001' });
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/crm/reminders',
					status: 200,
					body: {
						items: [
							fakeReminder({
								lead_id: id,
								state: 'pending',
								lead_name: lead.contact_name,
								lead_phone_e164: '+919812345678'
							})
						],
						has_more: false,
						sort: 'due:asc'
					}
				},
				{ method: 'GET', path: `/api/v1/crm/leads/${id}`, status: 200, body: lead },
				{
					method: 'GET',
					path: `/api/v1/crm/leads/${id}/calls`,
					status: 200,
					body: { items: [], has_more: false }
				},
				{
					method: 'GET',
					path: '/api/v1/users/names',
					status: 200,
					body: { names: [] }
				}
			]);
			await page.goto(`/leads/followups/${id}`);
			await expect(page.getByTestId('lead-detail')).toBeVisible();
			await expectClean(page, 'main');
		});

		test('quotations — empty', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/quotations',
					status: 200,
					body: { items: [], has_more: false, sort: 'created:desc' }
				}
			]);
			await page.goto('/orders/quotations');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('orders — empty', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/orders',
					status: 200,
					body: { items: [], has_more: false, sort: 'created:desc' }
				}
			]);
			await page.goto('/orders');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments — an overdue invoice open beside the Due list', async ({ page }) => {
			const invoice = fakeReceivable(
				{
					invoice_id: '00000000-0000-4000-8000-000000000a01',
					status: 'overdue',
					days_past_due: 4,
					due_on: '2026-12-10',
					outstanding_paise: 50_000,
					in_cheques_paise: 0,
					last_reminded_at: null
				},
				{ seed: 'a11y-payments-due' }
			);
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: [
					'orders.payments.read',
					'orders.payments.record',
					'orders.credit.manage',
					'orders.orders.read',
					'crm.leads.read'
				]
			});
			await registerMocks([
				noCredit(invoice.customer_lead_id),
				noApplications('orders'),
				{
					method: 'GET',
					path: '/api/v1/orders/receivables',
					status: 200,
					body: { items: [invoice], has_more: false, sort: 'created:desc' }
				},
				{
					method: 'GET',
					path: `/api/v1/orders/receivables/${invoice.invoice_id}`,
					status: 200,
					body: { ...invoice, reminders: [] }
				},
				{
					method: 'GET',
					path: `/api/v1/orders/customer-accounts/${invoice.customer_lead_id}`,
					status: 200,
					body: fakeCustomerAccount(
						{ customer_lead_id: invoice.customer_lead_id, state: 'over_limit', hold: 'auto' },
						{ seed: 'a11y-payments-account' }
					)
				}
			]);
			await page.goto(`/payments/due/${invoice.invoice_id}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments — an opening balance open beside the Due list (/payments/due/opening/{id})', async ({
			page
		}) => {
			const id = '00000000-0000-4000-8000-000000000a05';
			const opening = fakeOpeningReceivable(
				{ id, status: 'overdue', outstanding_paise: 50_000, payments: [] },
				{ seed: 'a11y-payments-opening' }
			);
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: [
					'orders.payments.read',
					'orders.payments.record',
					'orders.orders.read',
					'crm.leads.read'
				]
			});
			await registerMocks([
				noApplications('orders'),
				{
					method: 'GET',
					path: '/api/v1/orders/receivables',
					status: 200,
					body: { items: [], has_more: false, sort: 'created:desc' }
				},
				{
					method: 'GET',
					path: `/api/v1/orders/opening-receivables/${id}`,
					status: 200,
					body: opening
				}
			]);
			await page.goto(`/payments/due/opening/${id}`);
			await expect(page.getByTestId('opening-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments — a customer open beside the Customers list', async ({ page }) => {
			const row = fakeCustomerAccountRow(
				{ outstanding_paise: 150_000, overdue_paise: 50_000, oldest_due_on: '2026-12-01' },
				{ seed: 'a11y-payments-customers' }
			);
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['orders.payments.read', 'orders.credit.manage', 'crm.leads.read']
			});
			await registerMocks([
				noCredit(row.customer_lead_id),
				noApplications('orders'),
				{
					method: 'GET',
					path: '/api/v1/orders/customer-accounts',
					status: 200,
					body: { items: [row], has_more: false, sort: 'created:desc' }
				},
				{
					method: 'GET',
					path: `/api/v1/orders/customer-accounts/${row.customer_lead_id}`,
					status: 200,
					body: fakeCustomerAccount(
						{ customer_lead_id: row.customer_lead_id, state: 'over_limit', hold: 'auto' },
						{ seed: 'a11y-payments-customer-account' }
					)
				}
			]);
			await page.goto(`/payments/customers/${row.customer_lead_id}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments — the Receipts list (/payments/receipts)', async ({ page }) => {
			const row = fakeReceiptRow(
				{ number: 'RCT-0007', customer_name: 'Sharma Medicos', cancelled_at: undefined },
				{ seed: 'a11y-payments-receipts' }
			);
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['orders.payments.read', 'orders.payments.record', 'crm.leads.read']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/receipts',
					status: 200,
					body: { items: [row], has_more: false, sort: 'date:desc' }
				}
			]);
			await page.goto('/payments/receipts');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('tasks — a task open beside the list (/tasks/{id})', async ({ page }) => {
			const task = fakeWorkItem(
				{ id: '00000000-0000-4000-8000-000000000a07', state: 'pending', lead_id: undefined },
				{ seed: 'a11y-tasks' }
			);
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['tasks.work_items.read', 'tasks.work_items.manage']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/tasks/work-items',
					status: 200,
					body: { items: [task], has_more: false, sort: 'due:asc' }
				},
				{ method: 'GET', path: `/api/v1/tasks/work-items/${task.id}`, status: 200, body: task },
				{
					method: 'GET',
					path: '/api/v1/tasks/work-items/dashboard',
					status: 200,
					body: fakeTaskCounts({ overdue: 2 })
				},
				{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
			]);
			await page.goto(`/tasks/${task.id}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments — a deposit slip open beside the slips', async ({ page }) => {
			const slip = fakeDepositSlip(
				{
					id: '00000000-0000-4000-8000-000000000a03',
					state: 'draft',
					deposit_on: null,
					cheque_count: 1,
					cheques: [
						{
							cheque_id: '00000000-0000-4000-8000-000000000a02',
							number: '400002',
							drawee_bank: 'HDFC Bank',
							drawer_name: 'Sharma Medicos',
							cheque_date: '2026-12-08',
							state: 'in_hand',
							amount_paise: 50_000
						}
					]
				},
				{ seed: 'a11y-payments-slip' }
			);
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['orders.payments.read', 'orders.cheques.reconcile']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/company/bank-accounts',
					status: 200,
					body: {
						items: [fakeBankAccount({ active: true }, { seed: 'a11y-slip-bank' })],
						has_more: false
					}
				},
				{
					method: 'GET',
					path: '/api/v1/orders/deposit-slips',
					status: 200,
					body: { items: [slip], has_more: false, sort: 'created:desc' }
				},
				{ method: 'GET', path: `/api/v1/orders/deposit-slips/${slip.id}`, status: 200, body: slip }
			]);
			await page.goto(`/payments/slips/${slip.id}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('settings — the company bank accounts', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['identity.tenants.view', 'company_settings.read', 'company_settings.manage']
			});
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				},
				{
					method: 'GET',
					path: '/api/v1/company/bank-accounts',
					status: 200,
					body: {
						items: [fakeBankAccount({ active: true }, { seed: 'a11y-bank-account' })],
						has_more: false
					}
				}
			]);
			await page.goto('/settings/tenant/bank-accounts');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('settings — the company drug licences', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['identity.tenants.view', 'identity.tenants.update']
			});
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				},
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}/drug-licences`,
					status: 200,
					body: {
						items: [
							fakeDrugLicence(
								{ valid_from: '2026-04-01', active: true, status: 'active' },
								{ seed: 'a11y-drug-licence', include: [] }
							)
						],
						has_more: false
					}
				}
			]);
			await page.goto('/settings/tenant/licences');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('settings — the company GST rates', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: [
					'identity.tenants.view',
					'company_settings.read',
					'company_settings.tax.manage'
				]
			});
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				},
				gstRatesList([
					fakeGstRate({ rate_bps: 1800, label: 'GST 18%', active: true }),
					fakeGstRate({ rate_bps: 500, label: 'GST 5%', active: false })
				])
			]);
			await page.goto('/settings/tenant/gst-rates');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('settings — the company drug schedules', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: [
					'identity.tenants.view',
					'company_settings.read',
					'company_settings.tax.manage'
				]
			});
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/tenants/${TEST_TENANT_ID}`,
					status: 200,
					body: fakeTenantDto()
				},
				{
					method: 'GET',
					path: '/api/v1/company/drug-schedule-classes',
					status: 200,
					body: fake(CompanyScheduleClassesDto, {
						items: [
							fake(CompanyScheduleClassDto, { label: 'Schedule H', active: true }),
							fake(CompanyScheduleClassDto, { label: 'Schedule X', active: false })
						]
					})
				}
			]);
			await page.goto('/settings/tenant/drug-schedules');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments — a deposited cheque open beside its list', async ({ page }) => {
			const c = fakeCheque(
				{
					id: '00000000-0000-4000-8000-000000000a02',
					state: 'deposited',
					days_to_date: -2,
					days_to_stale: 80,
					legal: null,
					returns: [],
					allocations: []
				},
				{ seed: 'a11y-payments-cheque' }
			);
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['orders.payments.read', 'orders.cheques.reconcile', 'crm.leads.read']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/cheques',
					status: 200,
					body: { items: [c], has_more: false, sort: 'created:desc' }
				},
				{ method: 'GET', path: `/api/v1/orders/cheques/${c.id}`, status: 200, body: c }
			]);
			await page.goto(`/payments/in-clearing/${c.id}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments — a bounced cheque with its Section 138 clock, and the sheets that change it', async ({
			page
		}) => {
			const lead = '00000000-0000-4000-8000-000000000a40';
			const c = fakeCheque(
				{
					id: '00000000-0000-4000-8000-000000000a05',
					customer_lead_id: lead,
					state: 'bounced',
					amount_paise: 60_000,
					unallocated_paise: 20_000,
					days_to_date: -2,
					days_to_stale: 60,
					allocations: [
						{
							order_id: '00000000-0000-4000-8000-000000000a71',
							amount_paise: 40_000,
							order_number: 'SO-0071',
							invoice_number: 'INV-0071'
						}
					],
					returns: [],
					legal: fakeChequeLegal(
						{ stage: 'complaint_window', next_deadline_of: 'complaint', days_left: 12 },
						{ seed: 'a11y-payments-legal' }
					)
				},
				{ seed: 'a11y-payments-bounced' }
			);
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: [
					'orders.payments.read',
					'orders.payments.record',
					'orders.cheques.reconcile',
					'orders.orders.read',
					'crm.leads.read'
				]
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/cheques',
					status: 200,
					body: { items: [c], has_more: false, sort: 'created:desc' }
				},
				{ method: 'GET', path: `/api/v1/orders/cheques/${c.id}`, status: 200, body: c },
				{
					method: 'GET',
					path: '/api/v1/orders/receivables',
					query: { customer_lead_id: lead },
					status: 200,
					body: { items: [], has_more: false, sort: 'created:desc' }
				},
				{
					method: 'GET',
					path: '/api/v1/orders/orders',
					status: 200,
					body: { items: [], has_more: false, sort: 'created:desc' }
				}
			]);
			await page.goto(`/payments/bounced/${c.id}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
			await page.getByRole('button', { name: 'Change what it pays' }).click();
			await expect(page.getByRole('dialog', { name: 'Change what it pays' })).toBeVisible();
			await page.waitForLoadState('networkidle');
			await settleForScan(page);
			await expectNoBlocking(page, '[role="dialog"]');
		});

		// RW2-M24: a record open in the detail pane, for each app of the area
		const COMMERCE: SignInOpts = {
			tier: 'tenant-admin',
			permissions: [
				'orders.orders.read',
				'orders.orders.manage',
				'orders.quotations.read',
				'orders.quotations.manage',
				'orders.payments.read',
				'orders.payments.record',
				'orders.invoices.read',
				'crm.leads.read',
				'dispatch.consignment_notes.read',
				'dispatch.consignment_notes.manage'
			]
		};
		const RECORD = (n: number) => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
		const LINE = fakeOrderLine({ product_id: RECORD(50) }, { seed: 'a11y-order-line' });
		const ORDER = fakeOrder({
			id: RECORD(1),
			tenant_id: TEST_TENANT_ID,
			state: 'delivered',
			items: [LINE],
			invoice_id: RECORD(4),
			consignment_note_id: RECORD(5)
		});
		const QUOTATION = fakeQuotation({
			id: RECORD(2),
			tenant_id: TEST_TENANT_ID,
			state: 'draft',
			items: [LINE]
		});
		const NOTE = fakeConsignmentNote({
			id: RECORD(5),
			tenant_id: TEST_TENANT_ID,
			order_id: RECORD(1),
			status: 'dispatched'
		});

		test('orders — an order open beside the list', async ({ page }) => {
			await signInAsTier(page, COMMERCE);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/receipts',
					status: 200,
					body: { items: [], has_more: false, sort: 'date:desc' }
				},
				noApplications('orders'),
				{
					method: 'GET',
					path: '/api/v1/orders/orders',
					status: 200,
					body: { items: [ORDER], has_more: false, sort: 'created:desc' }
				},
				{ method: 'GET', path: `/api/v1/orders/orders/${ORDER.id}`, status: 200, body: ORDER },
				{
					method: 'GET',
					path: `/api/v1/orders/orders/${ORDER.id}/payments`,
					status: 200,
					body: { payments: [], has_more: false }
				},
				{
					method: 'GET',
					path: `/api/v1/orders/orders/${ORDER.id}/invoice`,
					status: 200,
					body: fakeInvoice({ id: RECORD(4), order_id: ORDER.id, items: [LINE] })
				},
				{
					method: 'GET',
					path: `/api/v1/orders/orders/${ORDER.id}/credit-notes`,
					status: 200,
					body: { credit_notes: [], has_more: false }
				},
				{
					method: 'GET',
					path: `/api/v1/orders/orders/${ORDER.id}/write-offs`,
					status: 200,
					body: { items: [], has_more: false }
				}
			]);
			await page.goto(`/orders/orders/${ORDER.id}`);
			await expect(page.getByTestId('order-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		// the trays of a credit sale: the advance still due, and stock Inventory could not hold
		for (const [name, over] of [
			[
				'short of its advance',
				{
					state: 'quotation_approved',
					advance: fake(
						OrderAdvanceDto,
						{
							mode: 'percent',
							required_paise: 50_000,
							paid_paise: 10_000,
							met: false,
							waived: false
						},
						{ seed: 'a11y-short-advance' }
					)
				}
			],
			[
				'short of stock',
				{
					state: 'confirmed',
					stock_state: 'short',
					stock: fake(
						OrderStockDto,
						{
							state: 'short',
							stalled: false,
							shortfalls: [
								fake(
									StockShortfallDto,
									{
										sku: 'PCM-650',
										description: 'Paracetamol 650',
										requested_quantity: 10,
										available_quantity: 4
									},
									{ seed: 'a11y-shortfall' }
								)
							]
						},
						{ seed: 'a11y-short-stock' }
					)
				}
			]
		] as const) {
			test(`orders — an order ${name}`, async ({ page }) => {
				const open = fakeOrder({
					id: RECORD(1),
					tenant_id: TEST_TENANT_ID,
					items: [LINE],
					invoice_id: undefined,
					consignment_note_id: undefined,
					...over
				} as never);
				await signInAsTier(page, {
					...COMMERCE,
					permissions: [...COMMERCE.permissions!, 'orders.credit.override']
				});
				await registerMocks([
					noApplications('orders'),
					{
						method: 'GET',
						path: '/api/v1/orders/receipts',
						status: 200,
						body: { items: [], has_more: false, sort: 'date:desc' }
					},
					{
						method: 'GET',
						path: '/api/v1/orders/orders',
						status: 200,
						body: { items: [open], has_more: false, sort: 'created:desc' }
					},
					{ method: 'GET', path: `/api/v1/orders/orders/${open.id}`, status: 200, body: open },
					{
						method: 'GET',
						path: `/api/v1/orders/orders/${open.id}/payments`,
						status: 200,
						body: { payments: [], has_more: false }
					}
				]);
				await page.goto(`/orders/orders/${open.id}`);
				await expect(page.getByTestId('order-detail')).toBeVisible();
				await page.waitForLoadState('networkidle');
				await expectClean(page, 'main');
			});
		}

		test('orders — a cancelled order whose money is settling', async ({ page }) => {
			const cancelled = fakeOrder({
				id: RECORD(1),
				tenant_id: TEST_TENANT_ID,
				state: 'cancelled',
				items: [LINE],
				invoice_id: undefined,
				token: undefined,
				held_money: undefined,
				cancellation: {
					money: 'refund',
					settlement: 'pending',
					kept_paise: 0,
					refunded_paise: 0,
					stalled: false
				}
			} as never);
			await signInAsTier(page, COMMERCE);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/orders',
					status: 200,
					body: { items: [cancelled], has_more: false, sort: 'created:desc' }
				},
				{
					method: 'GET',
					path: `/api/v1/orders/orders/${cancelled.id}`,
					status: 200,
					body: cancelled
				},
				{
					method: 'GET',
					path: `/api/v1/orders/orders/${cancelled.id}/payments`,
					status: 200,
					body: { payments: [], has_more: false }
				},
				{
					method: 'GET',
					path: '/api/v1/orders/receipts',
					status: 200,
					body: { items: [], has_more: false, sort: 'date:desc' }
				}
			]);
			await page.goto(`/orders/orders/${cancelled.id}`);
			await expect(page.getByTestId('order-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments — a receipt open beside the Receipts list', async ({ page }) => {
			const row = fakeReceiptRow(
				{ number: 'RCT-0007', customer_name: 'Sharma Medicos', cancelled_at: undefined },
				{ seed: 'a11y-payments-receipt' }
			);
			const receipt = fakeReceipt(
				{
					...row,
					earmark: 'none',
					stalled: false,
					order_effect: null,
					refunds: [],
					cancel: { order_choices: [] }
				} as never,
				{ seed: 'a11y-payments-receipt-detail' }
			);
			await signInAsTier(page, {
				tier: 'tenant-admin',
				permissions: ['orders.payments.read', 'orders.payments.record', 'crm.leads.read']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/receipts',
					status: 200,
					body: { items: [row], has_more: false, sort: 'date:desc' }
				},
				{ method: 'GET', path: `/api/v1/orders/receipts/${row.id}`, status: 200, body: receipt },
				{
					method: 'GET',
					path: `/api/v1/crm/leads/${receipt.customer_lead_id}`,
					status: 200,
					body: fakeLead({ id: receipt.customer_lead_id })
				},
				{
					method: 'GET',
					path: '/api/v1/orders/credit-applications',
					status: 200,
					body: { items: [], has_more: false }
				}
			]);
			await page.goto(`/payments/receipts/${row.id}`);
			await expect(page.getByTestId('receipt-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('dispatch — the Withdrawn view', async ({ page }) => {
			await signInAsTier(page, COMMERCE);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/dispatch/consignment-notes',
					status: 200,
					body: { items: [{ ...NOTE, status: 'withdrawn' }], has_more: false }
				}
			]);
			await page.goto('/dispatch/withdrawn');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('quotations — a quotation open beside the list', async ({ page }) => {
			await signInAsTier(page, COMMERCE);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/quotations',
					status: 200,
					body: { items: [QUOTATION], has_more: false, sort: 'created:desc' }
				},
				{
					method: 'GET',
					path: `/api/v1/orders/quotations/${QUOTATION.id}`,
					status: 200,
					body: QUOTATION
				}
			]);
			await page.goto(`/orders/quotations/${QUOTATION.id}`);
			await expect(page.getByTestId('quotation-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('invoices — the list', async ({ page }) => {
			await signInAsTier(page, COMMERCE);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/invoices',
					status: 200,
					body: { items: [fakeInvoiceRow()], has_more: false, sort: 'issued_at:desc' }
				}
			]);
			await page.goto('/invoices');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('invoices — one open beside the list', async ({ page }) => {
			const invoice = fakeInvoice();
			await signInAsTier(page, COMMERCE);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/invoices',
					status: 200,
					body: {
						items: [fakeInvoiceRow({ id: invoice.id })],
						has_more: false,
						sort: 'issued_at:desc'
					}
				},
				{ method: 'GET', path: `/api/v1/orders/invoices/${invoice.id}`, status: 200, body: invoice }
			]);
			await page.goto(`/invoices/${invoice.id}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('dispatch — the list of every note', async ({ page }) => {
			await signInAsTier(page, COMMERCE);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/dispatch/consignment-notes',
					status: 200,
					body: { items: [NOTE], has_more: false }
				}
			]);
			await page.goto('/dispatch');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('dispatch — a note open beside the list', async ({ page }) => {
			await signInAsTier(page, COMMERCE);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/dispatch/consignment-notes',
					status: 200,
					body: { items: [NOTE], has_more: false }
				},
				{
					method: 'GET',
					path: `/api/v1/dispatch/consignment-notes/${NOTE.id}`,
					status: 200,
					body: NOTE
				},
				{
					method: 'GET',
					path: `/api/v1/orders/orders/${NOTE.order_id}`,
					status: 200,
					body: fakeOrder({ id: NOTE.order_id })
				}
			]);
			await page.goto(`/dispatch/${NOTE.id}`);
			await expect(page.getByTestId('consignment-note-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		// the Targets report: the tree with a member open, and the grid that sets a month
		// the company's month, by the app's own business clock (never the browser's zone)
		// the page's clock runs from FAKE_NOW (the fixedClock fixture), never the machine's
		const TARGET_CAL = calendarAt(new Date(FAKE_NOW));
		const TARGET_MONTH = TARGET_CAL.thisMonth;
		const TARGET_MEMBER = RECORD(61);
		const TARGETS = fake(
			SalesTargetsResponse,
			{
				basis: 'billed',
				from: TARGET_MONTH,
				to: TARGET_MONTH,
				current_period: TARGET_MONTH,
				current_day: TARGET_CAL.day,
				may_edit_past: true,
				nodes: [
					fake(
						SalesTargetNode,
						{
							membership_id: TARGET_MEMBER,
							name: 'Asha Rao',
							active: true,
							depth: 0,
							target_paise: 65_000_000,
							achieved_paise: 51_000_000,
							team_target_paise: 65_000_000,
							team_achieved_paise: 51_000_000,
							version: 1,
							products: [],
							can_set: true
						},
						{ seed: 'a11y-target-node' }
					)
				]
			},
			{ seed: 'a11y-targets' }
		);
		const TARGET_MOCK = {
			method: 'GET' as const,
			path: '/api/v1/sales-targets',
			status: 200,
			body: TARGETS
		};

		test('reports — the targets of the month, a member open', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['orders.orders.read', 'orders.targets.manage']
			});
			await registerMocks([
				TARGET_MOCK,
				// the open member's history and the names it shows
				{
					method: 'GET',
					path: `/api/v1/sales-targets/${TARGET_MEMBER}/${TARGET_MONTH}/history`,
					status: 200,
					body: fake(SalesTargetHistoryResponse, {
						membership_id: TARGET_MEMBER,
						period: TARGET_MONTH,
						versions: []
					})
				},
				{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
			]);
			await page.goto('/reports/targets/month');
			await page.getByTestId('targets-list').getByText('Asha Rao').click();
			await expect(page.getByTestId('target-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('reports — set targets', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['orders.orders.read', 'orders.targets.manage']
			});
			await registerMocks([TARGET_MOCK]);
			await page.goto('/reports/targets/set');
			await expect(page.getByTestId('set-targets')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		for (const route of ['', '/sales-register', '/day-book', '/gstr-1', '/gstr-3b']) {
			test(`reports${route || ' — the catalogue'}`, async ({ page }) => {
				await signInAsTier(page, {
					tier: 'tenant-user',
					permissions: [
						'reports.sales.view',
						'reports.sales.export',
						'reports.gst.view',
						'reports.gst.export'
					]
				});
				// GSTR-3B's two tables read one path; Go titles each, and the title names the table's region
				await registerMocks(
					[
						['sales-registers'],
						['gstr-1-returns'],
						['gstr-3b-returns'],
						['gstr-3b-returns', '3.2']
					].map(([name, section]) => ({
						method: 'GET' as const,
						path: `/api/v1/orders/reports/${name}`,
						...(section && { query: { section } }),
						status: 200,
						body: {
							key: name,
							title: section ? `${name} ${section}` : name,
							period: { from: '2026-11-01', to: '2026-11-30' },
							generated_at: '2026-11-24T05:00:00Z',
							columns: [
								{ key: 'number', label: 'Number', kind: 'text', total: false, priority: 1 },
								{ key: 'value', label: 'Value', kind: 'money', total: true, priority: 1 }
							],
							rows: [{ number: 'INV-1', value: 150000 }],
							totals: { value: 150000 },
							row_count: 1,
							has_more: false
						}
					}))
				);
				await page.goto(`/reports${route}`);
				await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
				await page.waitForLoadState('networkidle');
				await expectClean(page, 'main');
			});
		}

		test('reports — grouped and compared', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['reports.sales.view', 'reports.sales.export']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/reports/sales-registers',
					status: 200,
					body: {
						key: 'sales-register',
						title: 'Sales register',
						period: { from: '2026-11-01', to: '2026-11-30' },
						compare_period: { from: '2026-10-01', to: '2026-10-31' },
						generated_at: '2026-11-24T05:00:00Z',
						group: 'customer',
						columns: [
							{ key: 'customer', label: 'Customer', kind: 'text', total: false, priority: 1 },
							{
								key: 'total',
								label: 'Total',
								kind: 'money',
								total: true,
								priority: 1,
								compare: true
							}
						],
						rows: [
							{
								key: RECORD(1),
								ids: { customer_lead_id: RECORD(1) },
								customer: 'Acme Pharma',
								total: 150000,
								compare: { total: 120000 },
								delta_bps: { total: 2500 }
							}
						],
						totals: { total: 150000 },
						compare_totals: { total: 120000 },
						row_count: 1,
						has_more: false
					}
				}
			]);
			await page.goto('/reports/sales-register?group=customer&compare=previous_period');
			await expect(page.getByRole('button', { name: 'Acme Pharma' })).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		// Activity targets: the tree with a member open (meters), and the grid of one month
		const activityMock = () => ({
			method: 'GET' as const,
			path: '/api/v1/analytics/activity-targets',
			status: 200,
			body: fake(ActivityTargetsResponse, {
				period: calendarAt(new Date(FAKE_NOW)).thisMonth,
				months: [calendarAt(new Date(FAKE_NOW)).thisMonth],
				members: [
					{
						membership_id: RECORD(61),
						name: 'Anita Sharma',
						reports_to: '',
						depth: 0,
						can_set: true,
						version: 1,
						targets: { calls: 100, collections_paise: 500000 },
						achieved: { calls: 40, collections_paise: 600000, orders: 3 }
					}
				]
			})
		});

		test('reports — activity targets, a member open', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['reports.performance.view']
			});
			await registerMocks([activityMock()]);
			await page.goto('/reports/activity-targets/month');
			await page.getByRole('button', { name: /Anita Sharma/ }).click();
			await expect(page.getByTestId('activity-target-detail')).toBeVisible();
			await expectClean(page, 'main');
		});

		test('reports — set activity targets', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['reports.performance.view', 'analytics.activity_targets.manage']
			});
			await registerMocks([activityMock()]);
			await page.goto('/reports/activity-targets/set');
			await expect(page.getByTestId('set-activity-targets')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		// Scorecards with a member open, the leaderboard and growth
		test('reports — performance, a member open', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['reports.performance.view']
			});
			const node = {
				...fake(Scorecards.shape.nodes.element, {}, { seed: 'scorecard' }),
				membership_id: RECORD(61),
				name: 'Anita Sharma',
				depth: 0,
				left: false
			};
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/analytics/scorecards',
					status: 200,
					body: fake(Scorecards, { nodes: [node] })
				},
				{
					method: 'GET',
					path: `/api/v1/analytics/scorecards/${RECORD(61)}`,
					status: 200,
					body: fake(MemberScorecard, {}, { seed: 'member' })
				}
			]);
			await page.goto('/reports/performance');
			await page.getByRole('button', { name: /Anita Sharma/ }).click();
			await expect(page.getByTestId('performance-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('reports — leaderboard', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				permissions: ['reports.leaderboard.view', 'reports.performance.view_team']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/analytics/leaderboards',
					status: 200,
					body: fake(Leaderboard, {
						metric: 'sales',
						can_view_entries: true,
						total: 9,
						has_more: false,
						next_cursor: undefined,
						entries: [1, 2, 3, 4].map((rank) => ({
							rank,
							membership_id: RECORD(rank),
							name: `Member ${rank}`,
							value: 1000 - rank
						})),
						me: { rank: 4, of: 9, value: 996 }
					})
				}
			]);
			await page.goto('/reports/leaderboard');
			await expect(page.getByTestId('leaderboard-me')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('reports — growth, compared', async ({ page }) => {
			await signInAsTier(page, { tier: 'tenant-user', permissions: ['reports.growth.view'] });
			const rows = ['2026-04', '2026-05'].map((month) => ({
				month,
				metrics: fake(GrowthFigures, { sales_paise: 100 }, { seed: month })
			}));
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/analytics/growth',
					status: 200,
					body: fake(Growth, { rows, compare_months: rows })
				}
			]);
			await page.goto('/reports/growth?compare=true');
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		// Purchase: every section's list, and a record open beside it (Payables and Job work show their summary)
		const BUYER: SignInOpts = {
			tier: 'tenant-admin',
			permissions: [
				'purchase.suppliers.read',
				'purchase.orders.read',
				'purchase.bills.read',
				'purchase.payments.read',
				'purchase.materials.read',
				'purchase.jobwork.read'
			]
		};
		const PURCHASE_SECTIONS: Array<[string, string]> = [
			['orders', 'orders'],
			['receipts', 'goods-receipts'],
			['bills', 'bills'],
			['payables', 'payables'],
			['payments', 'payments'],
			['returns', 'debit-notes'],
			['suppliers', 'suppliers'],
			['materials', 'materials'],
			['reorder', 'reorder-suggestions'],
			['job-work', 'job-work-challans']
		];
		for (const [section, endpoint] of PURCHASE_SECTIONS) {
			test(`purchase ${section} — the list and its summary or empty pane`, async ({ page }) => {
				await signInAsTier(page, BUYER);
				const aux = [
					{ path: '/api/v1/purchase/job-work-balances', body: { items: [] } },
					{
						path: '/api/v1/purchase/payables/ageing-buckets',
						body: Object.fromEntries(
							['not_due', 'days_1_15', 'days_16_30', 'days_31_60', 'over_60', 'due_soon'].map(
								(k) => [k, { count: 0, amount_paise: 0 }]
							)
						)
					}
				];
				await registerMocks([
					{
						method: 'GET',
						path: `/api/v1/purchase/${endpoint}`,
						status: 200,
						// the payments list says the sort it applied
						body: {
							items: [],
							has_more: false,
							...(section === 'payments' ? { sort: 'date:desc' } : {})
						}
					},
					...aux.map((a) => ({ method: 'GET' as const, path: a.path, status: 200, body: a.body }))
				]);
				await page.goto(`/purchase/${section}`);
				await page.waitForLoadState('networkidle');
				await expectClean(page, 'main');
			});
		}

		test('purchase orders — an order open beside the list', async ({ page }) => {
			await signInAsTier(page, BUYER);
			const PO = fakePurchaseOrder({
				id: RECORD(60),
				number: 'PO-0001',
				supplier_name: 'Sun Pharma',
				state: 'placed'
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/purchase/orders',
					status: 200,
					body: { items: [PO], has_more: false }
				},
				{ method: 'GET', path: `/api/v1/purchase/orders/${PO.id}`, status: 200, body: PO }
			]);
			await page.goto(`/purchase/orders/${PO.id}`);
			await expect(page.getByTestId('purchase-order-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('purchase bills — a bill open beside the list', async ({ page }) => {
			await signInAsTier(page, BUYER);
			const BILL = fakePurchaseBill({ id: RECORD(61), number: 'PB-0001', review: 'needs_review' });
			await registerMocks([
				noApplications('purchase'),
				{
					method: 'GET',
					path: '/api/v1/purchase/bills',
					status: 200,
					body: { items: [BILL], has_more: false }
				},
				{ method: 'GET', path: `/api/v1/purchase/bills/${BILL.id}`, status: 200, body: BILL }
			]);
			await page.goto(`/purchase/bills/${BILL.id}`);
			await expect(page.getByTestId('purchase-bill-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		// lane OA: a payables row of the old books, a bill landed without its number, open beside the list
		test('purchase payables — an opening bill open beside the list (/purchase/payables/opening/{id})', async ({
			page
		}) => {
			await signInAsTier(page, {
				...BUYER,
				permissions: [...BUYER.permissions!, 'purchase.suppliers.import']
			});
			const OPENING = fakeOpeningPayable(
				{
					id: RECORD(62),
					kind: 'bill',
					outstanding_paise: 50_000,
					missing_fields: [{ field: 'bill_number', blocks: [] }]
				},
				{ seed: 'a11y-purchase-opening' }
			);
			await registerMocks([
				noApplications('purchase'),
				{
					method: 'GET',
					path: '/api/v1/purchase/payables',
					status: 200,
					body: { items: [], has_more: false }
				},
				{
					method: 'GET',
					path: `/api/v1/purchase/opening-payables/${OPENING.id}`,
					status: 200,
					body: OPENING
				}
			]);
			await page.goto(`/purchase/payables/opening/${OPENING.id}`);
			await expect(page.getByTestId('opening-payable-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('inventory — empty', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/inventory/products',
					status: 200,
					body: { items: [], has_more: false, sort: 'created:desc' }
				}
			]);
			await page.goto('/inventory');
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('inventory — a medicine open beside the list', async ({ page }) => {
			const STOCK_PRODUCT = stockProduct(1);
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/inventory/products',
					status: 200,
					body: { items: [STOCK_PRODUCT], has_more: false, sort: 'created:desc' }
				},
				{
					method: 'GET',
					path: `/api/v1/inventory/products/${STOCK_PRODUCT.id}`,
					status: 200,
					body: STOCK_PRODUCT
				},
				{
					method: 'GET',
					path: `/api/v1/inventory/products/${STOCK_PRODUCT.id}/fefo-batches`,
					status: 200,
					body: { items: [] }
				}
			]);
			await page.goto(`/inventory/medicines/${STOCK_PRODUCT.id}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('inventory — the batch and movement registers', async ({ page }) => {
			await signInAsTier(page, {
				...TENANT_CRM,
				permissions: ['inventory.catalog.read', 'inventory.stock.read']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/inventory/batches',
					status: 200,
					body: {
						items: [{ ...stockBatch(10, 1), product_name: 'Paracip 500' }],
						has_more: false,
						sort: 'expiry:asc'
					}
				},
				{
					method: 'GET',
					path: '/api/v1/inventory/movements',
					status: 200,
					body: {
						items: [
							{ ...stockMovement(20, 10, 1), batch_number: 'PCM-2211', product_name: 'Paracip 500' }
						],
						has_more: false,
						sort: 'occurred:desc'
					}
				}
			]);
			await registerMocks([
				{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
			]);
			for (const view of ['batches', 'movements']) {
				await page.goto(`/inventory/${view}`);
				await expect(page.getByTestId(`${view}-list`).getByRole('link')).toBeVisible();
				await page.waitForLoadState('networkidle');
				await expectClean(page, 'main');
			}
		});

		// the Import inbox of each app (workbook importer): a held row open beside the rows still to fix, and an empty inbox
		const INBOX_ROW = (id: string, kind: 'products' | 'customer_accounts', sourceKey: string) =>
			fakeInboxRow(
				{
					id,
					kind,
					source_key: sourceKey,
					status: 'open',
					reasons: [{ code: 'required', field: 'name' }],
					waiting_children: []
				},
				{ seed: `a11y-inbox-${kind}` }
			);

		test('stock import inbox — a held medicine open beside the rows to fix', async ({ page }) => {
			const row = INBOX_ROW(RECORD(70), 'products', 'P9');
			await signInAsTier(page, {
				tier: 'tenant-user',
				rank: 10,
				permissions: ['inventory.catalog.read', 'inventory.catalog.import']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/imports/inbox',
					status: 200,
					body: { items: [row], has_more: false }
				},
				{ method: 'GET', path: `/api/v1/imports/inbox/${row.id}`, status: 200, body: row }
			]);
			await page.goto(`/inventory/import-inbox/${row.id}`);
			await expect(page.getByTestId('import-row-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('payments import inbox — a held customer account open beside the rows to fix', async ({
			page
		}) => {
			const row = INBOX_ROW(RECORD(71), 'customer_accounts', 'C9');
			await signInAsTier(page, {
				tier: 'tenant-user',
				rank: 10,
				permissions: ['orders.payments.read', 'orders.customers.import']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/imports/inbox',
					status: 200,
					body: { items: [row], has_more: false }
				},
				{ method: 'GET', path: `/api/v1/imports/inbox/${row.id}`, status: 200, body: row }
			]);
			await page.goto(`/payments/import-inbox/${row.id}`);
			await expect(page.getByTestId('import-row-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('purchase import inbox — nothing to fix', async ({ page }) => {
			await signInAsTier(page, {
				tier: 'tenant-user',
				rank: 10,
				permissions: ['purchase.suppliers.read', 'purchase.suppliers.import']
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/imports/inbox',
					status: 200,
					body: { items: [], has_more: false }
				}
			]);
			await page.goto('/purchase/import-inbox');
			await expect(page.getByTestId('import-inbox-list')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test.describe('marketplace and supply', () => {
			const at = '2026-12-18T09:00:00Z';
			const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
			const get = (path: string, body: unknown) => ({
				method: 'GET' as const,
				path: `/api/v1/${path}`,
				status: 200,
				body
			});
			const wallet = get(
				'lead-wallet',
				fake(
					LeadWalletResponse,
					{
						mode: 'complimentary',
						allowance_total: 50,
						allowance_used: 12,
						allowance_left: 38,
						block: null
					},
					{ seed: 1 }
				)
			);

			const buyer = (page: Page, permissions: string[]) =>
				signInAsTier(page, { tier: 'tenant-user', permissions });
			const staff = (page: Page, permissions: string[]) =>
				signInAsTier(page, {
					tier: 'platform-super',
					permissions,
					is_super_user: true,
					tenant_id: TEST_TENANT_ID,
					tenant_slug: TEST_TENANT_SLUG
				});
			const scan = async (page: Page, path: string, ready: string | RegExp) => {
				await page.goto(path);
				await expect(page.getByText(ready).first()).toBeVisible();
				await page.waitForLoadState('networkidle');
				await expectClean(page, 'main');
			};

			test('browse — cards with a filled cart', async ({ page }) => {
				await buyer(page, [
					'marketplace.leads.browse',
					'marketplace.wallet.read',
					'marketplace.leads.purchase',
					'crm.leads.assign'
				]);
				const card = fake(MarketplaceLeadDto, {
					id: uid(701),
					masked_name: 'R*** P***',
					exclusive: false
				});
				await registerMocks([
					get('marketplace/leads', {
						items: [card],
						has_more: false,
						sort: 'last_verified_at:desc',
						account_block: null
					}),
					get(
						`marketplace/leads/${card.id}`,
						fake(MarketplaceLeadDetailDto, { ...card, owned: false, purchase: null })
					),
					get('users/search', { members: [] }),
					wallet
				]);
				await scan(page, '/marketplace/browse', 'R*** P***');
				await page.getByTestId('marketplace-list').getByRole('checkbox').check();
				await page.getByRole('button', { name: 'Add to cart' }).click();
				await page.getByTestId('cart-button').click();
				await expect(page.getByTestId('cart-lines')).toBeVisible();
				await expectClean(page);
			});

			test('my purchases — one opened', async ({ page }) => {
				await buyer(page, ['marketplace.purchases.read', 'crm.leads.read']);
				const one = fake(PurchaseDto, {
					id: uid(702),
					state: 'confirmed',
					failure_code: null,
					stalled: false,
					crm_lead_id: uid(703),
					crm_linked_existing: true,
					buyer_membership_id: uid(704)
				});
				await registerMocks([
					get('marketplace/purchases', {
						items: [one],
						has_more: false,
						sort: 'purchased_at:desc'
					}),
					get(`marketplace/purchases/${one.id}`, one),
					{ ...get('users/names', { error: 'forbidden', message: 'no' }), status: 403 }
				]);
				await scan(page, `/marketplace/purchases/${one.id}`, 'Bought by');
			});

			test('wallet — statement', async ({ page }) => {
				await buyer(page, ['marketplace.wallet.read']);
				const entry = fake(LeadWalletEntryDto, {
					id: uid(705),
					kind: 'complimentary_use',
					amount_paisa: 0
				});
				await registerMocks([
					wallet,
					get('lead-wallet/entries', { items: [entry], has_more: false, sort: 'at:desc' })
				]);
				await scan(page, '/marketplace/wallet', 'Free lead');
			});

			const contact = fake(
				UnverifiedContactDto,
				{
					id: uid(711),
					contact_name: 'Test Contact',
					mobile_e164: '+919000000000',
					state: 'new',
					city: 'Ambala',
					state_geo: 'Haryana',
					created_at: at,
					do_not_contact: false,
					callback_at: null,
					callback_end_at: null
				},
				{ seed: 2 }
			);
			const contactDetail = fake(
				ContactDetailDto,
				{
					...contact,
					publishing: false,
					platform_lead_id: null,
					verified_at: null,
					rejected_at: null,
					rejection_reason: '',
					rejection_reason_code: '',
					do_not_contact_mark: { on: false, reason: '', set_at: null, set_by_membership_id: null },
					duplicates: [],
					duplicates_more: false,
					calls_count: 0
				},
				{ seed: 3 }
			);
			const tiers = [
				fake(
					TierDto,
					{
						code: 'standard',
						default_sale_limit: 6,
						base_price_paisa: 50000,
						updated_at: at,
						updated_by: null
					},
					{ seed: 1 }
				)
			];

			for (const view of ['queue', 'contacts']) {
				test(`supply ${view} — one contact opened`, async ({ page }) => {
					await staff(page, ['platform.unverified_contacts.manage']);
					await registerMocks([
						get('platform/unverified-contacts', {
							...fakePage(() => contact, 1, { sort: 'created_at:desc' }),
							view: 'browse'
						}),
						get(`platform/unverified-contacts/${contact.id}`, contactDetail),
						get(
							`platform/unverified-contacts/${contact.id}/calls`,
							fakePage(() => null, 0, { sort: 'logged_at:desc' })
						),
						get('platform/catalogue/tiers', tiers)
					]);
					await scan(page, `/supply/${view}/${contact.id}`, 'Log call');
				});
			}

			test('supply uploads — one opened', async ({ page }) => {
				await staff(page, ['platform.unverified_contacts.manage']);
				const upload = fake(ContactUploadDto, {
					id: uid(712),
					file_name: 'contacts.xlsx',
					rows: 10,
					created: 8,
					uploaded_at: at,
					state: 'open',
					state_counts: undefined,
					approval: null
				});
				await registerMocks([
					get(
						'platform/contact-uploads',
						fakePage(() => upload, 1, { sort: 'uploaded_at:desc' })
					),
					get(`platform/contact-uploads/${upload.id}`, upload),
					get('platform/catalogue/tiers', tiers),
					get('users/names', { names: [] })
				]);
				await scan(page, `/supply/uploads/${upload.id}`, 'contacts.xlsx');
			});

			test('supply catalogue — one lead opened', async ({ page }) => {
				await staff(page, ['platform.marketplace_catalogue.manage']);
				const lead = fake(CatalogueLeadDetailDto, {
					id: uid(713),
					contact_name: 'Test Contact',
					mobile_e164: '+919000000000',
					email: '',
					tier: 'standard',
					listing_state: 'listed',
					unlisted_reason: null,
					price_override_paisa: null,
					last_verified_at: at,
					do_not_contact: false,
					buyers: []
				});
				await registerMocks([
					get(
						'platform/catalogue/leads',
						fakePage(() => lead, 1, { sort: 'last_verified_at:desc' })
					),
					get(`platform/catalogue/leads/${lead.id}`, lead),
					get('platform/catalogue/tiers', tiers)
				]);
				await scan(page, `/supply/catalogue/${lead.id}`, 'Unlist');
			});

			test('supply tiers', async ({ page }) => {
				await staff(page, ['platform.marketplace_catalogue.manage']);
				await registerMocks([
					get('platform/catalogue/tiers', tiers),
					get('platform/catalogue/discount-rules', fake(DiscountRuleDto))
				]);
				await scan(page, '/supply/tiers', 'Edit discount');
			});

			test('supply upload — the file step', async ({ page }) => {
				await staff(page, ['platform.unverified_contacts.manage']);
				await page.goto('/supply/upload');
				await expect(page.locator('input[type="file"]')).toBeAttached();
				await page.waitForLoadState('networkidle');
				await expectClean(page, 'main');
			});

			const entitlement = fake(
				EntitlementDto,
				{
					tenant_id: ACME.id,
					company_name: 'Acme Pharma',
					slug: ACME.slug,
					mode: 'complimentary',
					allowance_total: 20,
					allowance_used: 3,
					allowance_left: 17,
					ends_on: null,
					daily_cap: null,
					used_today: 0,
					set_at: at,
					set_by_person_id: null
				},
				{ seed: 4 }
			);
			const pilotMocks = () => [
				get(
					'platform/lead-entitlements',
					fakePage(() => entitlement, 1, { sort: 'company_name:asc' })
				),
				get(`platform/lead-entitlements/${ACME.id}`, entitlement),
				get('tenants', { tenants: [ACME], has_more: false }),
				get(`tenants/${ACME.id}`, ACME)
			];
			const PILOTS = ['platform.tenants.view', 'platform.lead_entitlements.manage'];

			test('supply pilots', async ({ page }) => {
				await staff(page, PILOTS);
				await registerMocks(pilotMocks());
				await scan(page, '/supply/pilots', 'Acme Pharma');
			});

			test('company scope — marketplace allowance', async ({ page, context }) => {
				const scheme = (await context.cookies()).find((c) => c.name === 'lk_ui');
				await staff(page, PILOTS);
				await registerMocks(pilotMocks());
				await page.goto('/supply/pilots');
				await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
				await page.getByRole('button', { name: 'Acme Pharma' }).click();
				await giveScopeReason(page);
				await page.waitForURL(/\/operator\/scope\/marketplace$/);
				// entering sets its own look cookie: the scheme under scan is put back
				if (scheme)
					await context.addCookies([{ name: 'lk_ui', value: scheme.value, url: appOrigin() }]);
				await page.goto('/operator/scope/marketplace');
				await expect(page.getByTestId('scope-allowance')).toBeVisible();
				await page.waitForLoadState('networkidle');
				await expectClean(page, '[data-shell="screen"]');
			});

			test('lead distribution rules — with a rule', async ({ page }) => {
				await buyer(page, ['crm.leads.assign', 'crm.distribution_rules.manage']);
				const rules = fake(
					DistributionRulesDto,
					{
						rules: [
							{
								kind: 'territory',
								pincode_prefixes: ['13'],
								districts: ['Ambala'],
								states: ['06'],
								members: [uid(721)]
							}
						],
						cap_open_leads: 25,
						fallback_membership_id: null,
						first_call_hours: 24,
						updated_at: at,
						updated_by_membership_id: null,
						version: 1
					},
					{ seed: 1 }
				);
				await registerMocks([
					get('crm/distribution-rules', rules),
					get('users', { users: [], has_more: false }),
					get('users/search', { members: [] }),
					get('users/names', {
						names: [{ id: uid(721), display_name: 'Test Member', status: 'active' }]
					})
				]);
				await scan(page, '/leads/rules', 'Distribution rules');
			});
		});
	});

	// A detail page whose record cannot be loaded still has exactly one <h1> (expectClean counts them).
	test.describe('@a11y detail pages that fail to load', () => {
		test.beforeEach(async () => {
			await resetMock();
		});

		const ID = '00000000-0000-4000-8000-0000000000aa';
		const TENANT_CRM: SignInOpts = {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'crm.leads.view', 'identity.permission_requests.view']
		};

		test('lead detail — not found', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/crm/leads/${ID}`,
					status: 404,
					body: { error: 'not_found', message: 'Not found' }
				},
				// the list the detail opens over
				{
					method: 'GET',
					path: '/api/v1/crm/leads',
					status: 200,
					body: { items: [], has_more: false, sort: 'created:desc' }
				}
			]);
			await page.goto(`/leads/${ID}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('permission request detail — not found', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/permission-requests/${ID}`,
					status: 404,
					body: { error: 'not_found', message: 'Not found' }
				},
				{
					method: 'GET',
					path: '/api/v1/permission-requests',
					status: 200,
					body: { requests: [], has_more: false, sort: 'created:desc' }
				}
			]);
			await page.goto(`/approvals/${ID}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('approvals — an email change to decide', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			const request = fakeEmailChangeRequest({ id: ID, state: 'pending' });
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/email-change-requests',
					status: 200,
					body: { requests: [request], has_more: false }
				},
				{
					method: 'GET',
					path: `/api/v1/email-change-requests/${ID}`,
					status: 200,
					body: request
				},
				{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
			]);
			await page.goto(`/approvals/queue/email-changes/${ID}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('stock counts — one being counted', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			const count = fake(StockCountDto, { id: ID, state: 'open' });
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/inventory/stock-counts',
					status: 200,
					body: { items: [count], has_more: false }
				},
				{ method: 'GET', path: `/api/v1/inventory/stock-counts/${ID}`, status: 200, body: count }
			]);
			await page.goto(`/inventory/counts/${ID}`);
			await expect(page.getByTestId('stock-count-detail')).toBeVisible();
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('approvals — a stock change to decide', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			const request = fake(StockChangeDto, {
				id: ID,
				state: 'pending',
				requested_by_me: false
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/inventory/adjustment-requests',
					status: 200,
					body: { items: [request], has_more: false }
				},
				{
					method: 'GET',
					path: `/api/v1/inventory/adjustment-requests/${ID}`,
					status: 200,
					body: request
				}
			]);
			await page.goto(`/approvals/queue/stock-changes/${ID}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});

		test('approvals — a discount request to decide', async ({ page }) => {
			await signInAsTier(page, TENANT_CRM);
			const request = fakeApproval({
				id: ID,
				kind: 'discount',
				state: 'pending',
				can_decide: true,
				can_withdraw: false
			});
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/orders/approvals',
					status: 200,
					body: { items: [request], has_more: false, sort: 'created:asc' }
				},
				{ method: 'GET', path: `/api/v1/orders/approvals/${ID}`, status: 200, body: request }
			]);
			await page.goto(`/approvals/queue/discounts/${ID}`);
			await page.waitForLoadState('networkidle');
			await expectClean(page, 'main');
		});
	});
}
