/**
 * The single nav/permission config: which entries each kind of caller sees, in
 * and out of tenant context. Visibility is a permission check on
 * `effective_permissions` (what Go computed) and nothing else.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	APPS,
	NAV_ROUTES,
	appForPath,
	canSee,
	meetsAccess,
	routeForPath,
	visibleNav,
	visibleViews,
	listViews,
	type NavRoute
} from '#lib/config/nav.ts';
import type { Capabilities } from '#lib/features/auth/capabilities.ts';
import { ACTION, P } from '#lib/features/auth/permissions.ts';
import {
	caps,
	NEW_TENANT_ADMIN,
	OPERATOR_ONE_PERMISSION,
	OWNER,
	persona,
	READ_ONLY_GRANTS,
	SALES_EXECUTIVE,
	SALES_MANAGER,
	SUPER_USER,
	TEAM_LEAD
} from '../../support/go-personas.ts';

const hrefs = (c: Capabilities | null, inTenantContext: boolean) =>
	visibleNav(c, inTenantContext).flatMap((s) => s.items.map((i) => i.href));

const PURCHASE_PAGES = [
	'/purchase/orders',
	'/purchase/receipts',
	'/purchase/bills',
	'/purchase/payables',
	'/purchase/payments',
	'/purchase/returns',
	'/purchase/suppliers',
	'/purchase/materials',
	'/purchase/reorder',
	'/purchase/job-work'
];

const OWN_ALL_TENANT_PAGES = [
	'/home',
	'/marketplace',
	'/settings/tenant',
	'/settings/users',
	'/team/holidays',
	'/team/attendance/month',
	'/team/attendance/register',
	'/team/attendance/corrections',
	'/team/attendance/sign-ins',
	'/team/leave',
	'/team/leave/balances',
	'/team/today',
	'/team/daily-reports',
	'/team/reviews',
	'/team/settings',
	'/settings/roles',
	'/leads',
	'/leads/calls',
	// each app's Import inbox (the workbook importer's held rows), by its import permission
	'/leads/import-inbox',
	'/leads/rules',
	'/leads/settings',
	'/orders',
	'/invoices',
	'/payments',
	'/payments/import-inbox',
	'/inventory',
	'/inventory/counts',
	'/inventory/import-inbox',
	'/reports',
	'/reports/targets',
	'/reports/activity-targets',
	'/reports/performance',
	'/reports/leaderboard',
	'/reports/growth',
	'/dispatch',
	'/tasks',
	'/tasks/series',
	...PURCHASE_PAGES,
	'/purchase/import-inbox',
	'/approvals',
	'/settings/account'
];

describe('visibleNav: capability set × tenant context → entries', () => {
	// `inContext: null` = the state cannot occur: only a platform operator can act inside a tenant
	// (Go: the scope header is honoured for operators), so no tenant member has that column.
	const table: Array<[string, Capabilities, string[], string[] | null]> = [
		['owner', OWNER, OWN_ALL_TENANT_PAGES, null],
		['new-tenant admin', NEW_TENANT_ADMIN, OWN_ALL_TENANT_PAGES, null],
		[
			'existing-tenant admin with the read bundle',
			persona({ grants: READ_ONLY_GRANTS }),
			[
				'/home',
				'/settings/tenant',
				'/settings/users',
				'/team/attendance/month',
				'/team/attendance/corrections',
				'/team/attendance/sign-ins',
				'/team/leave',
				'/team/leave/balances',
				'/team/daily-reports',
				'/team/reviews',
				'/settings/roles',
				'/leads',
				'/leads/calls',
				'/orders',
				'/reports',
				'/reports/targets',
				'/reports/activity-targets',
				'/reports/performance',
				'/reports/leaderboard',
				'/tasks',
				'/tasks/series',
				'/approvals',
				'/settings/account'
			],
			null
		],
		[
			'sales manager',
			SALES_MANAGER,
			[
				'/home',
				'/marketplace',
				'/settings/users',
				'/team/holidays',
				'/team/attendance/month',
				'/team/attendance/register',
				'/team/attendance/corrections',
				'/team/attendance/sign-ins',
				'/team/leave',
				'/team/leave/balances',
				'/team/today',
				'/team/daily-reports',
				'/team/reviews',
				'/settings/roles',
				'/leads',
				'/leads/calls',
				'/leads/rules',
				'/orders',
				'/invoices',
				'/payments',
				'/inventory',
				'/inventory/counts',
				'/reports',
				'/reports/targets',
				'/reports/activity-targets',
				'/reports/performance',
				'/reports/leaderboard',
				'/tasks',
				'/tasks/series',
				'/approvals',
				'/settings/account'
			],
			null
		],
		[
			// Go's Team Lead holds the directory views, crm leads and the team tier of orders (ADR 0075).
			'team lead',
			TEAM_LEAD,
			[
				'/home',
				'/settings/users',
				'/team/holidays',
				'/team/attendance/month',
				'/team/attendance/register',
				'/team/attendance/corrections',
				'/team/attendance/sign-ins',
				'/team/leave',
				'/team/leave/balances',
				'/team/today',
				'/team/daily-reports',
				'/team/reviews',
				'/settings/roles',
				'/leads',
				'/leads/calls',
				'/leads/rules',
				'/orders',
				'/invoices',
				'/payments',
				'/reports',
				'/reports/targets',
				'/reports/activity-targets',
				'/reports/performance',
				'/reports/leaderboard',
				'/tasks',
				'/tasks/series',
				'/approvals',
				'/settings/account'
			],
			null
		],
		[
			// Go's Sales Executive holds no inventory permission (the Sales Manager reads inventory).
			'sales executive',
			SALES_EXECUTIVE,
			[
				'/home',
				'/team/holidays',
				'/team/attendance/month',
				'/team/attendance/corrections',
				'/team/attendance/sign-ins',
				'/team/leave',
				'/team/leave/balances',
				'/team/daily-reports',
				'/team/reviews',
				'/leads',
				'/leads/calls',
				'/orders',
				'/invoices',
				'/payments',
				'/reports',
				'/reports/targets',
				'/reports/activity-targets',
				'/reports/performance',
				'/reports/leaderboard',
				'/tasks',
				'/tasks/series',
				'/approvals',
				'/settings/account'
			],
			null
		],
		[
			'operator with one platform permission',
			OPERATOR_ONE_PERMISSION,
			// Go adds identity.tenants.view for platform.tenants.view, so the operator's OWN tenant page
			// (the platform tenant) is readable too.
			[
				'/home',
				'/operator/tenants',
				'/settings/tenant',
				'/team/attendance/month',
				'/team/attendance/corrections',
				'/team/attendance/sign-ins',
				'/team/leave',
				'/team/leave/balances',
				'/team/daily-reports',
				'/team/reviews',
				'/reports/activity-targets',
				'/reports/performance',
				'/reports/leaderboard',
				'/tasks',
				'/tasks/series',
				'/approvals',
				'/settings/account'
			],
			[
				'/home',
				'/operator/tenants',
				'/operator/scope/profile',
				'/operator/scope/activity',
				'/operator/scope/settings',
				'/settings/account'
			]
		],
		[
			'super user',
			SUPER_USER,
			[
				'/home',
				'/marketplace',
				'/supply',
				'/operator/tenants',
				'/operator/persons',
				// the People app's second view, offered by its own access rule (SectionNav reads it)
				'/operator/email-change-requests',
				'/operator/audit',
				'/settings/tenant',
				'/settings/users',
				'/team/holidays',
				'/team/attendance/month',
				'/team/attendance/register',
				'/team/attendance/corrections',
				'/team/attendance/sign-ins',
				'/team/leave',
				'/team/leave/balances',
				'/team/today',
				'/team/daily-reports',
				'/team/reviews',
				'/team/settings',
				'/settings/roles',
				'/leads',
				'/leads/calls',
				'/leads/import-inbox',
				'/leads/rules',
				'/leads/settings',
				'/orders',
				'/invoices',
				'/payments',
				'/payments/import-inbox',
				'/inventory',
				'/inventory/counts',
				'/inventory/import-inbox',
				'/reports',
				'/reports/targets',
				'/reports/activity-targets',
				'/reports/performance',
				'/reports/leaderboard',
				'/reports/growth',
				'/dispatch',
				'/tasks',
				'/tasks/series',
				...PURCHASE_PAGES,
				'/purchase/import-inbox',
				'/approvals',
				'/settings/account'
			],
			[
				'/home',
				'/operator/tenants',
				'/operator/persons',
				'/operator/scope/profile',
				'/operator/scope/members',
				'/operator/scope/roles',
				'/operator/scope/activity',
				'/operator/scope/settings',
				'/operator/scope/marketplace',
				'/leads',
				'/orders',
				'/invoices',
				'/payments',
				'/inventory',
				'/settings/account'
			]
		]
	];

	it.each(table)('%s', (_name, c, own, inContext) => {
		expect(hrefs(c, false)).toEqual(own);
		if (inContext) expect(hrefs(c, true)).toEqual(inContext);
	});

	it('in tenant context a non-super operator loses Leads / Orders / Inventory (Go 403s their reads); a super user keeps them', () => {
		const operator = caps(
			[P.platformTenantsView, P.crmLeadsRead, P.ordersOrdersRead, P.inventoryCatalogRead],
			{ is_platform: true }
		);
		expect(hrefs(operator, false)).toEqual(
			expect.arrayContaining(['/leads', '/orders', '/inventory'])
		);
		expect(hrefs(operator, true)).not.toContain('/leads');
		expect(hrefs(operator, true)).not.toContain('/orders');
		expect(hrefs(operator, true)).not.toContain('/inventory');
		expect(hrefs({ ...operator, is_super_user: true }, true)).toEqual(
			expect.arrayContaining(['/leads', '/orders', '/inventory'])
		);
	});

	it('a caller with no capabilities sees nothing, in either context', () => {
		expect(hrefs(null, false)).toEqual([]);
		expect(hrefs(null, true)).toEqual([]);
	});

	it('a caller with no permissions still sees the always-available entries', () => {
		expect(hrefs(caps([]), false)).toEqual([
			'/home',
			'/team/attendance/month',
			'/team/attendance/corrections',
			'/team/attendance/sign-ins',
			'/team/leave',
			'/team/leave/balances',
			'/team/daily-reports',
			'/team/reviews',
			'/reports/activity-targets',
			'/reports/performance',
			'/reports/leaderboard',
			'/tasks',
			'/tasks/series',
			'/approvals',
			'/settings/account'
		]);
	});

	it('never decides on tier, rank, is_super_user or is_platform', () => {
		const flags = caps([], {
			tier: 'owner',
			rank: 0,
			is_super_user: true,
			is_platform: true,
			tenant_slug: 'platform',
			permissions: ['tenant.admin']
		});
		expect(hrefs(flags, false)).toEqual([
			'/home',
			'/team/attendance/month',
			'/team/attendance/corrections',
			'/team/attendance/sign-ins',
			'/team/leave',
			'/team/leave/balances',
			'/team/daily-reports',
			'/team/reviews',
			'/reports/activity-targets',
			'/reports/performance',
			'/reports/leaderboard',
			'/tasks',
			'/tasks/series',
			'/approvals',
			'/settings/account'
		]);
		expect(hrefs(flags, true)).toEqual(['/home', '/settings/account']);
	});

	it('Platform access is platform.audit.view and nothing else, outside a company context', () => {
		const audit = caps([P.platformAuditView], { is_platform: true });
		expect(hrefs(audit, false)).toContain('/operator/audit');
		expect(hrefs(audit, true)).not.toContain('/operator/audit');
		// tenant.admin never implies it, and the tenant-view operator does not get it for free
		expect(hrefs(caps([P.platformTenantsView]), false)).not.toContain('/operator/audit');
		expect(hrefs(OWNER, false)).not.toContain('/operator/audit');
	});

	it('the scope tree is gated per operator permission: members / roles', () => {
		const ctx = (p: string) => hrefs(caps([p]), true);
		expect(ctx(P.platformUsersView)).toContain('/operator/scope/members');
		expect(ctx(P.platformUsersManage)).toContain('/operator/scope/members');
		expect(ctx(P.platformRolesView)).toContain('/operator/scope/roles');
		expect(ctx(P.platformRolesManage)).toContain('/operator/scope/roles');
		expect(ctx(P.platformUsersView)).not.toContain('/operator/scope/roles');
		expect(ctx(P.platformRolesView)).not.toContain('/operator/scope/members');
		expect(ctx(P.platformTenantsManage)).toEqual(
			expect.arrayContaining(['/operator/scope/profile', '/operator/scope/settings'])
		);
	});

	it('/inventory needs catalog permissions: stock permissions alone reach nothing', () => {
		expect(hrefs(caps([P.inventoryStockRead, P.inventoryStockManage]), false)).not.toContain(
			'/inventory'
		);
		expect(hrefs(caps([P.inventoryCatalogManage]), false)).toContain('/inventory');
	});

	it('/orders needs the orders list: quotations alone reach nothing (the list answers 403), and neither do the scope tiers', () => {
		expect(hrefs(caps([P.ordersQuotationsRead]), false)).not.toContain('/orders');
		expect(
			hrefs(caps([P.ordersQuotationsRead, P.ordersQuotationsReadAll, P.ordersOrdersReadAll]), false)
		).not.toContain('/orders');
		expect(hrefs(caps([P.ordersOrdersRead]), false)).toContain('/orders');
	});

	it('/approvals shows for either side of the flow', () => {
		expect(hrefs(caps([P.identityRolesApprove]), false)).toContain('/approvals');
		expect(hrefs(caps([P.identityMetaRequestPermissionElevation]), false)).toContain('/approvals');
		expect(hrefs(caps([P.identityUsersView]), false)).toContain('/approvals');
		expect(hrefs(caps([P.identityUsersView]), true)).not.toContain('/approvals');
	});

	it('hidden (guard-only) entries are never listed', () => {
		const listed = visibleNav(OWNER, false).flatMap((s) => s.items.map((i) => i.key));
		expect(listed).not.toContain('quotations');
	});
});

describe('NAV_ROUTES', () => {
	const routes = Object.entries(NAV_ROUTES) as Array<[string, NavRoute]>;

	it('has one entry per href', () => {
		const all = routes.map(([, r]) => r.href);
		expect(new Set(all).size).toBe(all.length);
	});

	it('every listed entry points at a route that exists', () => {
		for (const [key, r] of routes) {
			if (r.hidden) continue;
			const dir = join(process.cwd(), 'src/routes/(app)', ...r.href.split('/').filter(Boolean));
			const page = ['+page.svelte', '+page.ts', '+layout.svelte', '+page.server.ts'];
			// an app whose record opens beside its list is ONE page with an optional id (`/settings/users/[[id=uuid]]`)
			const optionalChildren = existsSync(dir)
				? readdirSync(dir).filter((name) => /^\[\[.+\]\]$/.test(name))
				: [];
			expect(
				[dir, ...optionalChildren.map((name) => join(dir, name))].some((d) =>
					page.some((f) => existsSync(join(d, f)))
				),
				`${key} -> ${r.href}`
			).toBe(true);
		}
	});

	it('canSee agrees with visibleNav', () => {
		for (const ctx of [false, true])
			for (const c of [OWNER, SALES_MANAGER, SUPER_USER, OPERATOR_ONE_PERMISSION]) {
				const listed = new Set<string>(
					visibleNav(c, ctx).flatMap((s) => s.items.map((i) => i.key))
				);
				for (const [key, r] of routes) {
					expect(canSee(c, r, ctx) && !r.hidden, `${key} ctx=${ctx}`).toBe(listed.has(key));
				}
			}
	});
});

describe('routeForPath', () => {
	it('resolves the longest matching prefix', () => {
		expect(routeForPath('/orders/quotations/x')?.href).toBe('/orders/quotations');
		expect(routeForPath('/orders/abc')?.href).toBe('/orders');
		expect(routeForPath('/leads/abc')?.href).toBe('/leads');
		expect(routeForPath('/operator/scope/members')?.href).toBe('/operator/scope/members');
	});
	it('"Complete your data" is a hidden page under Home, guarded by Go\'s own permission for its read', () => {
		expect(routeForPath('/home/complete-your-data')).toBe(NAV_ROUTES.homeCompleteness);
		expect(NAV_ROUTES.homeCompleteness.hidden).toBe(true);
		expect(NAV_ROUTES.homeCompleteness.access).toEqual({
			kind: 'any',
			permissions: [P.homeDataCompletenessView]
		});
	});
	it('the team import pages are routes of their own, guarded by the import permission', () => {
		expect(routeForPath('/settings/users/import')).toBe(NAV_ROUTES.teamImport);
		expect(routeForPath('/operator/scope/members/import')).toBe(NAV_ROUTES.scopeMembersImport);
		expect(NAV_ROUTES.teamImport.access).toEqual({
			kind: 'any',
			permissions: [P.identityUsersImport]
		});
		expect(NAV_ROUTES.scopeMembersImport.access).toEqual({
			kind: 'any',
			permissions: [P.platformUsersCreate, P.platformUsersManage]
		});
		// Team without the import permission does not open the import page
		expect(canSee(persona({ grants: [P.identityUsersView] }), NAV_ROUTES.teamImport, false)).toBe(
			false
		);
	});
	it("the company workbook import: under Settings with any kind's import permission; an operator impersonates", () => {
		expect(routeForPath('/settings/import')).toBe(NAV_ROUTES.companyImport);
		expect(NAV_ROUTES.companyImport).toMatchObject({
			context: 'own',
			hidden: true,
			access: {
				kind: 'any',
				permissions: [P.purchaseSuppliersImport, P.inventoryCatalogImport, P.ordersCustomersImport]
			}
		});
		// Go refuses every non-identity write under X-Tenant-Id: an operator imports while impersonating, not in a scope
		expect(NAV_ROUTES).not.toHaveProperty('scopeImport');
		// one source: the workbook page opens with any of the kinds' own import pages' permissions
		expect(NAV_ROUTES.companyImport.access).toEqual({
			kind: 'any',
			permissions: [
				NAV_ROUTES.purchaseImport,
				NAV_ROUTES.inventoryImport,
				NAV_ROUTES.paymentsImport
			].flatMap((route) => (route.access.kind === 'any' ? route.access.permissions : []))
		});
		for (const permission of [P.purchaseSuppliersImport, P.ordersCustomersImport])
			expect(
				canSee(persona({ grants: [permission], rank: 10 }), NAV_ROUTES.companyImport, false)
			).toBe(true);
		expect(
			canSee(persona({ grants: [P.purchaseSuppliersRead] }), NAV_ROUTES.companyImport, false)
		).toBe(false);
		expect(APPS.find((a) => a.key === 'settings')?.routes).toContain('companyImport');
	});
	it.each([
		[
			'/purchase/import/suppliers',
			'purchaseImport',
			P.purchaseSuppliersImport,
			P.purchaseSuppliersRead
		],
		[
			'/inventory/import/medicines',
			'inventoryImport',
			P.inventoryCatalogImport,
			P.inventoryCatalogManage
		],
		[
			'/inventory/import/batches',
			'inventoryImport',
			P.inventoryCatalogImport,
			P.inventoryCatalogManage
		]
	] as const)(
		"%s is a route of its own, guarded by the kind's import permission",
		(path, key, importing, reading) => {
			const route = NAV_ROUTES[key];
			expect(routeForPath(path)).toBe(route);
			expect(route.access).toEqual({ kind: 'any', permissions: [importing] });
			expect(route.context).toBe('own');
			// the app's own reader does not open its import page
			expect(canSee(persona({ grants: [reading] }), route, false)).toBe(false);
			expect(canSee(persona({ grants: [reading, importing], rank: 10 }), route, false)).toBe(true);
		}
	);
	it('an app import is not its Import inbox', () => {
		expect(routeForPath('/purchase/import-inbox')).not.toBe(NAV_ROUTES.purchaseImport);
	});
	it('does not match look-alike prefixes or unknown paths', () => {
		expect(routeForPath('/leads-archive')).toBeNull();
		expect(routeForPath('/nowhere')).toBeNull();
	});
});

describe('the create-role page and the create action are one rule', () => {
	const operatorRoles = persona({
		isPlatform: true,
		grants: [P.platformTenantsView, P.platformRolesManage]
	});
	it('its entry reads ACTION.roleCreate: nothing is spelled twice', () => {
		const access = NAV_ROUTES.roleNew.access;
		expect(access.kind === 'any' && access.permissions).toEqual([...ACTION.roleCreate]);
	});
	it('an operator with platform.roles.manage may open it inside a tenant context (Go allows POST /roles there)', () => {
		expect(canSee(operatorRoles, NAV_ROUTES.roleNew, true)).toBe(true);
	});
	it('no company admin may open it (roles are written by LeadKart only), at home or inside a context', () => {
		expect(canSee(NEW_TENANT_ADMIN, NAV_ROUTES.roleNew, false)).toBe(false);
		const operatorOwner = persona({
			isPlatform: true,
			roles: ['Company Owner'],
			grants: [P.platformTenantsView]
		});
		expect(canSee(operatorOwner, NAV_ROUTES.roleNew, true)).toBe(false);
	});
});

describe('meetsAccess: the one permission rule behind canSee', () => {
	it('answers without redirecting, for null capabilities too', () => {
		expect(meetsAccess(null, NAV_ROUTES.team)).toBe(false);
		expect(meetsAccess(caps([P.identityUsersView]), NAV_ROUTES.team)).toBe(true);
		expect(meetsAccess(caps([]), NAV_ROUTES.team)).toBe(false);
	});
	it('is_platform / is_super_user alone grant no name; tenant.admin implies nothing on the web', () => {
		expect(meetsAccess(caps([], { is_platform: true }), NAV_ROUTES.tenants)).toBe(false);
		expect(meetsAccess(caps([], { is_super_user: true }), NAV_ROUTES.roleNew)).toBe(false);
		expect(meetsAccess(caps(['tenant.admin']), NAV_ROUTES.team)).toBe(false);
	});
	it('the scope entry is what may enter (or stay in) a tenant context: platform.tenants.view', () => {
		expect(meetsAccess(OPERATOR_ONE_PERMISSION, NAV_ROUTES.scope)).toBe(true);
		expect(meetsAccess(NEW_TENANT_ADMIN, NAV_ROUTES.scope)).toBe(false);
	});
});

describe('the entitlement pages need both permissions', () => {
	const both = [P.platformLeadEntitlementsManage, P.platformTenantsView];
	const sees = (
		route: (typeof NAV_ROUTES)[keyof typeof NAV_ROUTES],
		inContext: boolean,
		...grants: string[]
	) => canSee(persona({ grants, isPlatform: true }), route, inContext);

	it.each([
		['/operator/scope/marketplace', 'scopeMarketplace', true],
		['/supply/pilots', 'supplyPilots', false]
	] as const)('%s', (href, key, inContext) => {
		const route = NAV_ROUTES[key];
		expect(routeForPath(href)).toBe(route);
		for (const only of both) expect(sees(route, inContext, only)).toBe(false);
		expect(sees(route, inContext, ...both)).toBe(true);
	});

	it('Supply opens for a pilots manager only when they can also enter a company', () => {
		for (const only of both) expect(sees(NAV_ROUTES.supply, false, only)).toBe(false);
		expect(sees(NAV_ROUTES.supply, false, ...both)).toBe(true);
	});

	it('the pages of Supply are not apps of their own', () => {
		for (const key of ['supplyUpload', 'supplyPilots'] as const) {
			expect(NAV_ROUTES[key].hidden).toBe(true);
			expect(appForPath(NAV_ROUTES[key].href)?.key).toBe('supply');
		}
	});
});

describe('the open bills import page', () => {
	it('opens with either kind: orders.customers.import or purchase.suppliers.import', () => {
		const route = NAV_ROUTES.paymentsImportOpenBills;
		expect(routeForPath('/payments/import/open-bills')).toBe(route);
		expect(route.access).toEqual({
			kind: 'any',
			permissions: [P.ordersCustomersImport, P.purchaseSuppliersImport]
		});
		const sees = (...grants: string[]) => canSee(persona({ grants, rank: 10 }), route, false);
		expect(sees(P.ordersCustomersImport)).toBe(true);
		expect(sees(P.purchaseSuppliersImport)).toBe(true);
		expect(sees(P.crmCustomersImport)).toBe(false);
	});
});

describe('the customers import page', () => {
	it('the customers import needs crm.customers.import and orders.customers.import', () => {
		const route = NAV_ROUTES.paymentsImportCustomers;
		expect(routeForPath('/payments/import/customers')).toBe(route);
		expect(route.access).toEqual({
			kind: 'all',
			permissions: [P.crmCustomersImport, P.ordersCustomersImport]
		});
		const sees = (...grants: string[]) => canSee(persona({ grants, rank: 10 }), route, false);
		expect(sees(P.ordersCustomersImport)).toBe(false);
		expect(sees(P.crmCustomersImport)).toBe(false);
		expect(sees(P.crmCustomersImport, P.ordersCustomersImport)).toBe(true);
	});
});

describe('the Import inbox of each app (workbook importer)', () => {
	const CASES = [
		['purchase', 'purchaseImportInbox', '/purchase/import-inbox', P.purchaseSuppliersImport],
		['stock', 'stockImportInbox', '/inventory/import-inbox', P.inventoryCatalogImport],
		['payments', 'paymentsImportInbox', '/payments/import-inbox', P.ordersCustomersImport],
		['leads', 'leadsImportInbox', '/leads/import-inbox', P.crmLeadsImport]
	] as const;

	it.each(CASES)(
		'%s: a view of its own, guarded by the import permission',
		(app, key, href, perm) => {
			const route = NAV_ROUTES[key];
			expect(route.href).toBe(href);
			// Payments' inbox also holds the customers kind (crm.customers.import): either opens it
			expect(route.access).toEqual({
				kind: 'any',
				permissions: app === 'payments' ? [perm, P.crmCustomersImport] : [perm]
			});
			expect(routeForPath(`${href}/00000000-0000-4000-8000-0000000000e1`)).toBe(route);
			expect(appForPath(href)?.key).toBe(app);
			expect(canSee(persona({ grants: [perm], rank: 10 }), route, false)).toBe(true);
			expect(canSee(persona({ grants: [] }), route, false)).toBe(false);
			// an operator works the inbox inside an impersonation session, never through X-Tenant-Id (writes are refused)
			expect(canSee(persona({ grants: [perm], rank: 10 }), route, true)).toBe(false);
		}
	);

	it('visibleViews lists only the views the caller may open', () => {
		const keys = ['stockImportInbox', 'purchaseImportInbox'] as const;
		expect(visibleViews(keys, persona({ grants: [P.inventoryCatalogImport], rank: 10 }))).toEqual([
			{ label: 'Import inbox', href: '/inventory/import-inbox' }
		]);
		expect(visibleViews(keys, persona({ grants: [P.inventoryCatalogRead] }))).toEqual([]);
	});

	it("listViews: the app's own list views for a caller who may open it, then its route views", () => {
		const lists = [{ label: 'Medicines', href: '/inventory/medicines' }];
		const views = (...grants: string[]) =>
			listViews('inventory', lists, ['stockImportInbox'], persona({ grants, rank: 10 }));
		expect(views(P.inventoryCatalogRead, P.inventoryCatalogImport)).toEqual([
			...lists,
			{ label: 'Import inbox', href: '/inventory/import-inbox' }
		]);
		expect(views(P.inventoryCatalogRead)).toEqual(lists);
		expect(views(P.inventoryCatalogImport)).toEqual([
			{ label: 'Import inbox', href: '/inventory/import-inbox' }
		]);
		expect(views()).toEqual([]);
		// in a company's scope a super user reads the lists, and the inbox is refused (an operator imports by impersonation)
		const superUser = persona({ isPlatform: true, isSuperUser: true });
		expect(listViews('inventory', lists, ['stockImportInbox'], superUser)).toHaveLength(2);
		expect(listViews('inventory', lists, ['stockImportInbox'], superUser, true)).toEqual(lists);
	});
});
