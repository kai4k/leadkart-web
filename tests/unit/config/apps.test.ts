/**
 * The app catalogue: built FROM `NAV_ROUTES` (an app lists route keys; visible = any of
 * its routes `canSee`), so the dock, the tab bar and the breadcrumbs cannot disagree
 * with the sidebar or the server guards.
 */
import { describe, expect, it } from 'vitest';
import {
	APPS,
	NAV_ROUTES,
	appForPath,
	appHref,
	appSections,
	routeForPath,
	visibleApps,
	visibleCreates,
	type NavRouteKey
} from '#lib/config/nav.ts';
import { APP_ICONS } from '#lib/config/nav-icons.ts';
import { P } from '#lib/features/auth/permissions.ts';
import {
	caps,
	NEW_TENANT_ADMIN,
	OPERATOR_ONE_PERMISSION,
	OWNER,
	SALES_EXECUTIVE,
	SALES_MANAGER,
	SUPER_USER,
	TEAM_LEAD
} from '../../support/go-personas.ts';

const keys = (c: Parameters<typeof visibleApps>[0], inContext = false) =>
	visibleApps(c, inContext).map((a) => a.key);

describe('visibleApps', () => {
	it('a member with no extra permissions sees Home, their own Team records, their own targets and Settings', () => {
		expect(keys(caps([]))).toEqual(['home', 'tasks', 'reports', 'team', 'settings']);
	});

	it('a tenant admin sees every company app', () => {
		expect(keys(NEW_TENANT_ADMIN)).toEqual([
			'home',
			'leads',
			'orders',
			'payments',
			'marketplace',
			'stock',
			'dispatch',
			'purchase',
			'tasks',
			'reports',
			'team',
			'settings'
		]);
		expect(keys(OWNER)).toEqual([
			'home',
			'leads',
			'orders',
			'payments',
			'marketplace',
			'stock',
			'dispatch',
			'purchase',
			'tasks',
			'reports',
			'team',
			'settings'
		]);
	});

	it('a sales executive sees Home, Leads, Orders, Settings (no stock; Team for their own records)', () => {
		expect(keys(SALES_EXECUTIVE)).toEqual([
			'home',
			'leads',
			'orders',
			'payments',
			'tasks',
			'reports',
			'team',
			'settings'
		]);
	});

	it('the Orders app opens for the orders list only: a quotations-only holder is not shown an app that answers 403', () => {
		expect(keys(caps([P.ordersQuotationsRead]))).not.toContain('orders');
		expect(keys(caps([P.ordersOrdersRead]))).toContain('orders');
	});

	it('a team lead sees Team; a sales manager sees Stock too', () => {
		expect(keys(TEAM_LEAD)).toEqual([
			'home',
			'leads',
			'orders',
			'payments',
			'tasks',
			'reports',
			'team',
			'settings'
		]);
		expect(keys(SALES_MANAGER)).toEqual([
			'home',
			'leads',
			'orders',
			'payments',
			// Go seeds the sales managers with marketplace browse, purchases and wallet reads
			'marketplace',
			'stock',
			'tasks',
			'reports',
			'team',
			'settings'
		]);
	});

	it('LeadKart staff at home see Companies (and People with the platform users permission)', () => {
		expect(keys(OPERATOR_ONE_PERMISSION)).toEqual([
			'home',
			'tasks',
			'reports',
			'team',
			'companies',
			'settings'
		]);
		expect(keys(SUPER_USER)).toContain('companies');
		expect(keys(SUPER_USER)).toContain('people');
	});

	it('LeadKart staff inside a company: Home, Leads, Orders, Stock, Companies (spec 6.5); never Team, People or Settings', () => {
		const inside = keys(SUPER_USER, true);
		expect(inside).toEqual(['home', 'leads', 'orders', 'payments', 'stock', 'companies']);
		for (const gone of ['team', 'people', 'settings']) expect(inside).not.toContain(gone);
	});

	it('Settings is last in every dock', () => {
		for (const c of [caps([]), OWNER, SALES_EXECUTIVE, OPERATOR_ONE_PERMISSION, SUPER_USER]) {
			const k = keys(c);
			expect(k[k.length - 1], k.join(',')).toBe('settings');
		}
	});

	it('a staff member without the super flag inside a company keeps Home and Companies only', () => {
		expect(keys(OPERATOR_ONE_PERMISSION, true)).toEqual(['home', 'companies']);
	});

	it('no capabilities, no apps', () => {
		expect(keys(null)).toEqual([]);
		expect(keys(null, true)).toEqual([]);
	});

	it('the approve permission alone opens nothing beyond the own-records apps', () => {
		expect(keys(caps([P.identityRolesApprove]))).toEqual([
			'home',
			'tasks',
			'reports',
			'team',
			'settings'
		]);
	});
});

describe('Marketplace and Supply', () => {
	const MARKET = [P.marketplaceLeadsBrowse];

	it('marketplace shows for a holder of browse in their own company', () => {
		expect(keys(caps(MARKET))).toContain('marketplace');
		expect(keys(caps([P.marketplaceWalletRead]))).toContain('marketplace');
		expect(keys(caps([P.marketplacePurchasesRead]))).toContain('marketplace');
		// buying alone opens nothing: the storefront needs browse, the other views their reads
		expect(keys(caps([P.marketplaceLeadsPurchase]))).not.toContain('marketplace');
		expect(keys(OWNER)).toContain('marketplace');
	});

	it('marketplace is absent in a scope', () => {
		expect(keys(SUPER_USER, true)).not.toContain('marketplace');
		expect(keys(caps(MARKET), true)).not.toContain('marketplace');
	});

	it('supply is never shown in a company context', () => {
		const staff = caps([P.platformUnverifiedContactsManage]);
		expect(keys(staff)).toContain('supply');
		expect(keys(staff, true)).not.toContain('supply');
		// a company's own people never hold a platform name, so no company dock has it
		for (const c of [OWNER, NEW_TENANT_ADMIN, SALES_MANAGER, TEAM_LEAD, SALES_EXECUTIVE])
			expect(keys(c)).not.toContain('supply');
		expect(keys(caps([P.platformMarketplaceCatalogueManage]))).toContain('supply');
		// Pilots opens companies: the entitlements permission alone opens nothing
		expect(keys(caps([P.platformLeadEntitlementsManage]))).not.toContain('supply');
		expect(keys(caps([P.platformLeadEntitlementsManage, P.platformTenantsView]))).toContain(
			'supply'
		);
	});

	it("a manager's tab bar keeps Leads and Orders above Marketplace", () => {
		const rank = (k: string) => APPS.find((a) => a.key === k)!.phonePriority;
		expect(rank('leads')).toBeGreaterThan(rank('marketplace'));
		expect(rank('orders')).toBeGreaterThan(rank('marketplace'));
		expect(rank('supply')).toBeLessThan(rank('settings'));
	});

	it('the guard resolves /marketplace/browse and /supply/queue/<id> to their root entries', () => {
		const id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
		expect(routeForPath('/marketplace/browse')?.href).toBe('/marketplace');
		expect(routeForPath(`/marketplace/purchases/${id}`)?.href).toBe('/marketplace');
		expect(routeForPath('/supply/queue')?.href).toBe('/supply');
		expect(routeForPath(`/supply/queue/${id}`)?.href).toBe('/supply');
		expect(appForPath('/supply/tiers')?.key).toBe('supply');
		expect(appForPath('/marketplace/wallet')?.key).toBe('marketplace');
	});

	it('each app has an icon, and Buy leads is offered only to a buyer', () => {
		expect(APP_ICONS.marketplace).toBeDefined();
		expect(APP_ICONS.supply).toBeDefined();
		expect(
			visibleCreates(caps([...MARKET, P.marketplaceLeadsPurchase]), false).map((c) => c.label)
		).toContain('Buy leads');
		expect(visibleCreates(caps(MARKET), false).map((c) => c.label)).not.toContain('Buy leads');
	});
});

describe('appForPath', () => {
	it('role detail belongs to Team', () => {
		expect(appForPath('/settings/roles/x')?.key).toBe('team');
		expect(appForPath('/settings/roles/new')?.key).toBe('team');
		expect(appForPath('/settings/users/abc')?.key).toBe('team');
	});
	it('approvals and account and tenant settings belong to Settings', () => {
		expect(appForPath('/approvals')?.key).toBe('settings');
		expect(appForPath('/settings/account')?.key).toBe('settings');
		expect(appForPath('/settings/tenant')?.key).toBe('settings');
	});
	it('the operator tree belongs to Companies; persons to People', () => {
		expect(appForPath('/operator/tenants')?.key).toBe('companies');
		expect(appForPath('/operator/scope/members')?.key).toBe('companies');
		expect(appForPath('/operator/scope')?.key).toBe('companies');
		expect(appForPath('/operator/persons')?.key).toBe('people');
	});
	it('the rest, and unknown paths', () => {
		expect(appForPath('/home')?.key).toBe('home');
		expect(appForPath('/orders/quotations/q1')?.key).toBe('orders');
		expect(appForPath('/inventory')?.key).toBe('stock');
		expect(appForPath('/leads/1')?.key).toBe('leads');
		expect(appForPath('/nowhere')).toBeNull();
	});
});

describe('appSections', () => {
	const team = APPS.find((a) => a.key === 'team')!;
	const labels = (c: Parameters<typeof visibleApps>[0]) =>
		appSections(team, c, false).map((s) => s.label);

	it('Team lists its visible routes; hidden ones are excluded', () => {
		expect(labels(SALES_MANAGER)).not.toContain('New role');
		expect(labels(SALES_MANAGER)).toEqual(expect.arrayContaining(['Team', 'Roles']));
	});
	it('the "to approve" link shows only to viewers who can approve', () => {
		expect(labels(caps([P.identityUsersView]))).not.toContain('To approve');
		expect(labels(caps([P.identityUsersView, P.identityRolesApprove]))).toContain('To approve');
		const link = appSections(team, caps([P.identityUsersView, P.identityRolesApprove]), false).find(
			(s) => s.label === 'To approve'
		);
		expect(link?.href).toBe('/approvals');
		// a discount or write-off approver is offered the same inbox
		expect(labels(caps([P.identityUsersView, P.ordersDiscountsApprove]))).toContain('To approve');
		expect(labels(caps([P.identityUsersView, P.ordersWriteOffsApprove]))).toContain('To approve');
	});
	it('Settings lists Account, Tenant settings and Approvals', () => {
		const settings = APPS.find((a) => a.key === 'settings')!;
		expect(appSections(settings, OWNER, false).map((s) => s.href)).toEqual([
			'/settings/tenant',
			'/approvals',
			'/settings/account'
		]);
	});
});

describe('appHref: where opening an app lands for this viewer', () => {
	const app = (k: string) => APPS.find((a) => a.key === k)!;

	it("a member's Settings is a page they can open, never Tenant Settings", () => {
		const href = appHref(app('settings'), caps([]), false);
		expect(href).not.toBe('/settings/tenant');
		expect(['/approvals', '/settings/account']).toContain(href);
	});
	it('an owner lands on Tenant Settings', () => {
		expect(appHref(app('settings'), OWNER, false)).toBe('/settings/tenant');
	});
	it("a roles-only admin's Team is Roles, not Users", () => {
		expect(appHref(app('team'), caps([P.identityRolesView]), false)).toBe('/settings/roles');
	});
	it("a users-only operator's People is the persons list", () => {
		expect(appHref(app('people'), caps([P.platformUsersView]), false)).toBe('/operator/persons');
	});
	it('without capabilities it falls back to the first route', () => {
		expect(appHref(app('leads'))).toBe(NAV_ROUTES.leads.href);
	});
});

describe('visibleCreates', () => {
	const ROLE = caps(['platform.roles.manage']);
	it('New role is offered at home and inside a company to a holder of platform.roles.manage', () => {
		expect(visibleCreates(ROLE, false).map((c) => c.label)).toEqual(['New role']);
		expect(visibleCreates(ROLE, true).map((c) => c.label)).toEqual(['New role']);
	});
	it('nothing without the permission', () => {
		expect(visibleCreates(caps([]), false)).toEqual([]);
		expect(visibleCreates(null, true)).toEqual([]);
	});
	it('a purchase manager can start a purchase order, at the company only (never inside another)', () => {
		// the orders list it lands on must open for them too (review B M8)
		const buyer = caps([P.purchaseOrdersManage, P.purchaseOrdersRead]);
		expect(visibleCreates(buyer, false).map((c) => c.label)).toEqual(['New purchase order']);
		expect(visibleCreates(buyer, true)).toEqual([]);
	});
});

describe('catalogue integrity', () => {
	it('every route key exists, belongs to at most one app, and every non-guard route has an app', () => {
		const seen = new Map<NavRouteKey, string>();
		for (const a of APPS)
			for (const r of a.routes) {
				expect(NAV_ROUTES[r], `${a.key}.${r}`).toBeDefined();
				expect(seen.has(r), `${r} twice`).toBe(false);
				seen.set(r, a.key);
			}
		for (const k of Object.keys(NAV_ROUTES)) expect(seen.has(k as NavRouteKey), k).toBe(true);
	});
	it('phone priorities are distinct and every app has an icon, except Home (its pebble is the LeadKart mark)', () => {
		const p = APPS.map((a) => a.phonePriority);
		expect(new Set(p).size).toBe(p.length);
		for (const a of APPS) {
			if (a.key === 'home') expect(APP_ICONS.home).toBeUndefined();
			else expect(APP_ICONS[a.key], a.key).toBeDefined();
		}
	});
	it('creates exist as routes today: New role reads the roleNew rule', () => {
		const team = APPS.find((a) => a.key === 'team')!;
		const c = team.create?.find((x) => x.label === 'New role');
		expect(c?.href).toBe(NAV_ROUTES.roleNew.href);
		expect(c?.access).toBe(NAV_ROUTES.roleNew.access);
	});
	it('count stays unset until a page supplies a source', () => {
		for (const a of APPS) expect(a.count).toBeUndefined();
	});
});
