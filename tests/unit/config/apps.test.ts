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
	appSections,
	visibleApps,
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
	it('a member with no extra permissions sees Home and Settings only', () => {
		expect(keys(caps([]))).toEqual(['home', 'settings']);
	});

	it('a tenant admin sees every company app', () => {
		expect(keys(NEW_TENANT_ADMIN)).toEqual([
			'home',
			'leads',
			'orders',
			'stock',
			'team',
			'settings'
		]);
		expect(keys(OWNER)).toEqual(['home', 'leads', 'orders', 'stock', 'team', 'settings']);
	});

	it('a sales executive sees Home, Leads, Orders, Settings (no stock, no team)', () => {
		expect(keys(SALES_EXECUTIVE)).toEqual(['home', 'leads', 'orders', 'settings']);
	});

	it('a team lead sees Team; a sales manager sees Stock too', () => {
		expect(keys(TEAM_LEAD)).toEqual(['home', 'leads', 'team', 'settings']);
		expect(keys(SALES_MANAGER)).toEqual(['home', 'leads', 'orders', 'stock', 'team', 'settings']);
	});

	it('LeadKart staff at home see Companies (and People with the platform users permission)', () => {
		expect(keys(OPERATOR_ONE_PERMISSION)).toEqual(['home', 'settings', 'companies']);
		expect(keys(SUPER_USER)).toContain('companies');
		expect(keys(SUPER_USER)).toContain('people');
	});

	it('LeadKart staff inside a company: Companies + the both-context apps; never Team or Settings', () => {
		const inside = keys(SUPER_USER, true);
		expect(inside).toEqual(['home', 'leads', 'orders', 'stock', 'companies', 'people']);
		expect(inside).not.toContain('team');
		expect(inside).not.toContain('settings');
	});

	it('a staff member without the super flag inside a company keeps Home and Companies only', () => {
		expect(keys(OPERATOR_ONE_PERMISSION, true)).toEqual(['home', 'companies']);
	});

	it('no capabilities, no apps', () => {
		expect(keys(null)).toEqual([]);
		expect(keys(null, true)).toEqual([]);
	});

	it('the approve permission alone opens no Team route, so no Team app', () => {
		expect(keys(caps([P.identityRolesApprove]))).toEqual(['home', 'settings']);
	});
});

describe('appForPath', () => {
	it('role detail belongs to Team', () => {
		expect(appForPath('/settings/roles/x')?.key).toBe('team');
		expect(appForPath('/settings/roles/new')?.key).toBe('team');
		expect(appForPath('/settings/users/abc')?.key).toBe('team');
	});
	it('permission requests and account and tenant settings belong to Settings', () => {
		expect(appForPath('/permission-requests')?.key).toBe('settings');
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
		expect(appForPath('/dashboard')?.key).toBe('home');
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
		expect(link?.href).toBe('/permission-requests');
	});
	it('Settings lists Account, Tenant settings and My access requests', () => {
		const settings = APPS.find((a) => a.key === 'settings')!;
		expect(appSections(settings, OWNER, false).map((s) => s.href)).toEqual([
			'/settings/tenant',
			'/permission-requests',
			'/settings/account'
		]);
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
	it('phone priorities are distinct and every app has an icon', () => {
		const p = APPS.map((a) => a.phonePriority);
		expect(new Set(p).size).toBe(p.length);
		for (const a of APPS) expect(APP_ICONS[a.key], a.key).toBeDefined();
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
