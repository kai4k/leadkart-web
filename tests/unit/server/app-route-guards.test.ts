/**
 * The server route guard over the real `(app)` route tree.
 *
 * ONE guard (`guardAppRoute`) reads ONE table (`nav.ts`). These tests walk
 * `src/routes/(app)` so a page added without an entry in the nav table, or
 * outside a guarded layout, fails here; then run every persona × tenant
 * context × page through the guard and compare it with what the sidebar shows.
 */
import { existsSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { canSee, routeForPath, visibleNav } from '#lib/config/nav.ts';
import { guardAppRoute, pathForRouteId } from '#lib/server/guards.ts';
import {
	NEW_TENANT_ADMIN,
	OPERATOR_ONE_PERMISSION,
	OWNER,
	persona,
	READ_ONLY_GRANTS,
	SALES_EXECUTIVE,
	SALES_MANAGER,
	SUPER_USER,
	TEAM_LEAD,
	caps
} from '../../support/go-personas.ts';
import { createAnalysis } from '../../support/server-file-guards.ts';
import { sourceFiles } from '../helpers/source-files.ts';

const APP_DIR = join(process.cwd(), 'src/routes/(app)');
const PAGE_FILE = /^\+page\.(svelte|ts|server\.ts)$/;

/**
 * Pages deliberately outside the guard, each with the reason. Keep this list
 * short: a page here is reachable by every signed-in user.
 */
const PINNED_EXCEPTIONS: Record<string, string> = {
	'/(app)/must-change-password':
		'The (app) layout sends every user with the forced-change flag here; it has no permission and no nav entry.',
	'/(app)/[...missing]':
		'The signed-in catch-all: its only load throws 404 (rendered by (app)/+error.svelte inside the shell). It shows nothing and calls nothing, so it has no permission and no nav entry; it is still behind the (app) layout (signed in, forced change).'
};

/** Route id (`/(app)/settings/users/[id]`) of every directory under (app) that holds a page. */
function pageRouteIds(): string[] {
	const pageDirs = new Set(sourceFiles(APP_DIR, { match: PAGE_FILE }).map((file) => dirname(file)));
	return [...pageDirs]
		.map(
			(dir) =>
				`/(app)${relative(APP_DIR, dir)
					.split(sep)
					.join('/')
					.replace(/^(?=.)/, '/')}`
		)
		.sort();
}

/** Every layout/page server file of the tree, read as one program: "guarded" is decided on the syntax tree. */
const analysis = createAnalysis(sourceFiles(APP_DIR, { match: /\+(page|layout)\.server\.ts$/ }));

/**
 * Is `export const load = guardAppRoute` (the real one, resolved by the type checker, never a name in
 * a comment or a local stub) exported from a layout/page server file on the way down to this page?
 */
function isGuarded(routeId: string): boolean {
	const segments = routeId.split('/').slice(2); // drop '' and '(app)'
	for (let depth = segments.length; depth >= 1; depth--) {
		const dir = join(APP_DIR, ...segments.slice(0, depth));
		for (const f of ['+layout.server.ts', '+page.server.ts']) {
			const file = join(dir, f);
			if (existsSync(file) && analysis.isSharedGuard(file)) return true;
		}
	}
	return false;
}

const GUARDED_IDS = pageRouteIds().filter((id) => !(id in PINNED_EXCEPTIONS));

describe('the (app) route tree', () => {
	it('finds the pages', () => {
		expect(pageRouteIds().length).toBeGreaterThan(25);
	});

	it.each(GUARDED_IDS)('%s resolves to a nav entry', (id) => {
		expect(routeForPath(pathForRouteId(id)), id).not.toBeNull();
	});

	it.each(GUARDED_IDS)('%s is under a guardAppRoute layout', (id) => {
		expect(isGuarded(id), id).toBe(true);
	});

	it('a comment, a string or a local stub that names guardAppRoute does not count as the guard', () => {
		const dir = join(APP_DIR, '__synthetic_guard__');
		const comment = join(dir, 'comment', '+layout.server.ts');
		const stub = join(dir, 'stub', '+layout.server.ts');
		const real = join(dir, 'real', '+layout.server.ts');
		const cast = join(dir, 'cast', '+layout.server.ts');
		const unexported = join(dir, 'unexported', '+layout.server.ts');
		const local = createAnalysis([], {
			[comment]:
				'// export const load = guardAppRoute;\nexport const load = async () => ({ note: "guardAppRoute" });',
			[stub]: 'const guardAppRoute = async () => {};\nexport const load = guardAppRoute;',
			[real]:
				"import { guardAppRoute } from '#lib/server/guards.ts';\nexport const load = guardAppRoute;",
			[cast]:
				"import { guardAppRoute } from '#lib/server/guards.ts';\nexport const load = <typeof guardAppRoute>guardAppRoute;",
			[unexported]:
				"import { guardAppRoute } from '#lib/server/guards.ts';\nconst load = guardAppRoute;"
		});
		expect(local.isSharedGuard(comment)).toBe(false);
		expect(local.isSharedGuard(stub)).toBe(false);
		expect(local.isSharedGuard(real)).toBe(true);
		expect(local.isSharedGuard(cast)).toBe(true);
		expect(local.isSharedGuard(unexported)).toBe(false);
	});

	it('pinned exceptions name real pages and are really unguarded', () => {
		for (const id of Object.keys(PINNED_EXCEPTIONS)) {
			expect(pageRouteIds()).toContain(id);
			expect(isGuarded(id), id).toBe(false);
			expect(PINNED_EXCEPTIONS[id]).toBeTruthy();
		}
	});
});

const PERSONAS = {
	owner: OWNER,
	'new-tenant admin': NEW_TENANT_ADMIN,
	'read-only grants (no tenant.admin)': persona({ grants: READ_ONLY_GRANTS }),
	'sales manager': SALES_MANAGER,
	'team lead': TEAM_LEAD,
	'sales executive': SALES_EXECUTIVE,
	'operator, one permission': OPERATOR_ONE_PERMISSION,
	'super user': SUPER_USER,
	'no permissions': caps([])
};

type ParentCaps = Awaited<
	ReturnType<Parameters<typeof guardAppRoute>[0]['parent']>
>['capabilities'];

async function outcome(
	routeId: string,
	capabilities: ParentCaps,
	inTenantContext: boolean
): Promise<string> {
	try {
		await guardAppRoute({
			route: { id: routeId },
			parent: () => Promise.resolve({ capabilities, inTenantContext })
		});
		return 'allowed';
	} catch (e) {
		const err = e as { status: number; location?: string };
		return err.location ? `${err.status} ${err.location}` : `${err.status}`;
	}
}

describe('guard matrix: persona x tenant context x page = what the nav shows', () => {
	for (const [name, persona] of Object.entries(PERSONAS)) {
		// Only a platform operator can act inside a tenant; a member never has that state.
		for (const inTenantContext of persona.is_platform ? [false, true] : [false]) {
			it(`${name}, ${inTenantContext ? 'in' : 'out of'} tenant context`, async () => {
				const listed = new Set(
					visibleNav(persona, inTenantContext).flatMap((s) => s.items.map((i) => i.href))
				);
				for (const id of GUARDED_IDS) {
					const entry = routeForPath(pathForRouteId(id))!;
					const expected = entry.hidden
						? canSee(persona, entry, inTenantContext)
						: listed.has(entry.href);
					const got = await outcome(id, persona, inTenantContext);
					expect(got === 'allowed', `${name} ctx=${inTenantContext} ${id} -> ${got}`).toBe(
						expected
					);
					if (!expected)
						expect(got).toMatch(/^303 \/(home|operator\/tenants|operator\/scope\/profile)$/);
				}
			});
		}
	}
});

describe('guard matrix: explicit expectations (independent of nav.ts)', () => {
	const allowedIds = async (persona: ParentCaps, inTenantContext: boolean) => {
		const ids: string[] = [];
		for (const id of GUARDED_IDS)
			if ((await outcome(id, persona, inTenantContext)) === 'allowed') ids.push(id);
		return ids.map((id) => id.replace('/(app)', ''));
	};
	const ACCOUNT = [
		'/settings/account',
		'/settings/account/activity',
		'/settings/account/notifications',
		'/settings/account/profile',
		'/settings/account/security',
		'/settings/account/sessions'
	];

	it('sales executive: CRM, orders, permission requests, account (Go gives it no inventory)', async () => {
		expect(await allowedIds(SALES_EXECUTIVE, false)).toEqual(
			[
				'/home',
				'/team/attendance/corrections',
				'/team/attendance/month',
				'/team/attendance/sign-ins',
				'/team/daily-reports',
				'/team/holidays',
				'/team/leave',
				'/team/leave/balances',
				'/team/reviews',
				'/leads',
				'/leads/[id=uuid]',
				'/leads/calls',
				'/leads/followups/[[id=uuid]]',
				'/leads/[view=leadview]/[[id=uuid]]',
				'/orders',
				'/orders/[kind=orderkind]/[[id=uuid]]',
				'/invoices/[[id=uuid]]',
				'/approvals',
				'/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]',
				'/approvals/[id=uuid]',
				'/payments',
				'/payments/[view=paymentview]/[[id=uuid]]',
				// what a customer owed before LeadKart, opened from the Due list (workbook importer)
				'/payments/due/opening/[id=uuid]',
				'/reports',
				'/reports/[report=reportkey]',
				'/reports/activity-targets',
				'/reports/activity-targets/[view=targetview]',
				'/reports/leaderboard',
				'/reports/performance',
				'/reports/targets',
				'/reports/targets/[view=targetview]',
				...ACCOUNT,
				'/tasks/[[id=uuid]]',
				'/tasks/series'
			].sort()
		);
	});

	it('existing-tenant admin with the read bundle: lists but not roles/new, no inventory', async () => {
		expect(await allowedIds(persona({ grants: READ_ONLY_GRANTS }), false)).toEqual(
			[
				'/home',
				'/tasks/[[id=uuid]]',
				'/tasks/series',
				'/team/attendance/corrections',
				'/team/attendance/month',
				'/team/attendance/sign-ins',
				'/team/daily-reports',
				'/team/leave',
				'/team/leave/balances',
				'/team/reviews',
				'/leads',
				'/leads/[id=uuid]',
				'/leads/calls',
				'/leads/followups/[[id=uuid]]',
				'/leads/[view=leadview]/[[id=uuid]]',
				'/orders',
				'/orders/[kind=orderkind]/[[id=uuid]]',
				'/approvals',
				'/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]',
				'/approvals/[id=uuid]',
				'/reports',
				'/reports/[report=reportkey]',
				'/reports/activity-targets',
				'/reports/activity-targets/[view=targetview]',
				'/reports/leaderboard',
				'/reports/performance',
				'/reports/targets',
				'/reports/targets/[view=targetview]',
				'/settings/roles/[[id=uuid]]',
				'/settings/tenant',
				// no activity: the audit trail needs identity.tenants.view_audit, not identity.tenants.view
				'/settings/tenant/contact',
				'/settings/tenant/licences',
				'/settings/tenant/preferences',
				'/settings/tenant/profile',
				// no business rules: the bundle has no company_settings.read (Go's commerce-settings gate)
				'/settings/tenant/security',
				'/settings/tenant/statutory',
				// no member, person or staff id is ever in a path (rule 10): a member opens as page state
				'/settings/users',
				'/settings/users/hierarchy',
				...ACCOUNT
			].sort()
		);
	});

	it('operator with platform.tenants.view only: the tenant list; the scope tree only inside a context', async () => {
		expect(await allowedIds(OPERATOR_ONE_PERMISSION, false)).toEqual(
			[
				'/home',
				'/tasks/[[id=uuid]]',
				'/tasks/series',
				'/team/attendance/corrections',
				'/team/attendance/month',
				'/team/attendance/sign-ins',
				'/team/daily-reports',
				'/team/leave',
				'/team/leave/balances',
				'/team/reviews',
				'/reports/activity-targets',
				'/reports/activity-targets/[view=targetview]',
				'/reports/leaderboard',
				'/reports/performance',
				// Go adds identity.tenants.view for platform.tenants.view: the operator's own tenant page.
				'/settings/tenant',
				'/settings/tenant/activity',
				'/settings/tenant/contact',
				'/settings/tenant/licences',
				'/settings/tenant/preferences',
				'/settings/tenant/profile',
				// Go's C5-2: platform.tenants.view carries company_settings.read (read, never write), so the business
				// rules, the bank accounts and the GST rates open too
				'/settings/tenant/documents',
				'/settings/tenant/rules',
				'/settings/tenant/bank-accounts',
				'/settings/tenant/gst-rates',
				'/settings/tenant/drug-schedules',
				'/settings/tenant/security',
				'/settings/tenant/statutory',
				// Go (workbook importer Task 12): platform.tenants.view carries home.data_completeness.view, so "Complete
				// your data" opens for the operator's own company too (the staff Home draws no card for it)
				'/home/complete-your-data',
				'/operator/tenants',
				'/approvals',
				'/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]',
				'/approvals/[id=uuid]',
				...ACCOUNT
			].sort()
		);
		expect(await allowedIds(OPERATOR_ONE_PERMISSION, true)).toEqual(
			[
				'/home',
				'/operator/scope',
				'/operator/scope/activity',
				'/operator/scope/profile',
				'/operator/scope/settings',
				'/operator/tenants',
				...ACCOUNT
			].sort()
		);
	});

	it('an owner outside any context sees no operator page', async () => {
		const ids = await allowedIds(OWNER, false);
		expect(ids.filter((id) => id.startsWith('/operator'))).toEqual([]);
		// Roles are written by LeadKart only (ADR 0073 addendum): no company owner reaches the create page.
		expect(ids).not.toContain('/settings/roles/new');
	});

	it('an owner has no tenant context to act in: own-tenant pages close in it', async () => {
		const ids = await allowedIds(OWNER, true);
		expect(
			ids.filter(
				(id) =>
					id.startsWith('/settings/') &&
					!id.startsWith('/settings/account') &&
					!id.startsWith('/settings/roles/new')
			)
		).toEqual([]);
		expect(ids).not.toContain('/approvals');
		expect(await outcome('/(app)/settings/users', OWNER, true)).toBe('303 /operator/scope/profile');
		// The create form exists in either context (an operator with platform.roles.manage may use it);
		// an owner's own-tenant identity.roles.create does not count there, so it is simply not theirs.
		expect(await outcome('/(app)/settings/roles/new', OWNER, true)).toBe('303 /home');
	});

	it('a caller with no permissions reaches the dashboard, permission requests (open to every member) and the account pages', async () => {
		expect(await allowedIds(caps([]), false)).toEqual(
			[
				'/home',
				'/tasks/[[id=uuid]]',
				'/tasks/series',
				'/team/attendance/corrections',
				'/team/attendance/month',
				'/team/attendance/sign-ins',
				'/team/daily-reports',
				'/team/leave',
				'/team/leave/balances',
				'/team/reviews',
				'/reports/activity-targets',
				'/reports/activity-targets/[view=targetview]',
				'/reports/leaderboard',
				'/reports/performance',
				'/approvals',
				'/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]',
				'/approvals/[id=uuid]',
				...ACCOUNT
			].sort()
		);
	});

	// RW1-M16: the Business rules tab shows only with company_settings.read (Go's GET commerce-settings gate);
	// a direct URL without it is refused by the guard like every other section, not a "No access" page.
	it('business rules need company_settings.read: the other company sections do not', async () => {
		const settingsOnly = caps(['identity.tenants.view']);
		expect(await outcome('/(app)/settings/tenant/profile', settingsOnly, false)).toBe('allowed');
		expect(await outcome('/(app)/settings/tenant/rules', settingsOnly, false)).toBe('303 /home');
		expect(await outcome('/(app)/settings/tenant/activity', settingsOnly, false)).toBe('303 /home');
		const auditor = caps(['identity.tenants.view_audit']);
		expect(await outcome('/(app)/settings/tenant/activity', auditor, false)).toBe('allowed');
		const reader = caps(['identity.tenants.view', 'company_settings.read']);
		expect(await outcome('/(app)/settings/tenant/rules', reader, false)).toBe('allowed');
		expect(await outcome('/(app)/settings/tenant/documents', settingsOnly, false)).toBe(
			'303 /home'
		);
		expect(await outcome('/(app)/settings/tenant/documents', reader, false)).toBe('allowed');
	});
});
