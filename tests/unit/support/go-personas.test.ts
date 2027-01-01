import { describe, expect, it } from 'vitest';
import { P } from '#lib/features/auth/permissions.ts';
import catalog from '#lib/api/generated/role-catalog.json';
import {
	ALL_PERMISSIONS,
	effectivePermissions,
	NO_PERMISSIONS,
	OPERATOR_ONE_PERMISSION,
	IMPERSONATION_CLAIMS,
	OWNER,
	persona,
	PLATFORM_RESERVED,
	SALES_EXECUTIVE,
	SALES_MANAGER,
	SUPER_USER,
	tierOfRank
} from '../../support/go-personas.ts';

/** The persona builder is the test-side copy of Go's projection: these cases pin the rules it copies. */
describe("go-personas: Go's effective_permissions rules", () => {
	it('projects every seeded role to the effective list Go publishes for it', () => {
		for (const role of catalog.roles) {
			expect(persona({ roles: [role.name] }).effective_permissions, role.name).toEqual(
				[...role.effective_permissions].sort()
			);
		}
	});

	it('decides every claims vector Go publishes the way Go does', () => {
		expect(catalog.decisions.length).toBeGreaterThan(0);
		for (const d of catalog.decisions) {
			const got = effectivePermissions({
				permissions: d.permission,
				isSuperUser: d.is_super_user,
				isPlatform: d.is_platform,
				isImpersonation: d.impersonation,
				rank: d.rank
			});
			expect(got, d.name).toEqual([...d.effective_permissions].sort());
		}
	});

	it('a super user satisfies EVERY catalogue name (not just the platform-reserved ones)', () => {
		expect(SUPER_USER.effective_permissions).toEqual([...ALL_PERMISSIONS].sort());
		expect(SUPER_USER.effective_permissions).toContain(P.crmLeadsRead);
		expect(SUPER_USER.effective_permissions).toContain(P.platformTenantsView);
	});

	it('tenant.admin implies every known name except the platform-reserved ones (and not itself twice)', () => {
		const eff = OWNER.effective_permissions;
		expect(eff).toContain('tenant.admin');
		expect(eff).toContain(P.identityTenantsUpdate);
		expect(eff).toContain(P.identityMetaRequestPermissionElevation);
		for (const reserved of PLATFORM_RESERVED) {
			if (reserved !== 'tenant.admin') expect(eff).not.toContain(reserved);
		}
		expect(eff).not.toContain(P.identityTenantsSuspend);
	});

	it('a platform operator holding platform.tenants.view also gets identity.tenants.view and view_audit, the commerce policy and the completeness checklist, and nothing else', () => {
		const eff = OPERATOR_ONE_PERMISSION.effective_permissions;
		expect(eff).toEqual(
			// a company's commerce policy is read-only to an operator who may view the company (Go C5-2), and so is
			// its "Complete your data" checklist (workbook importer Task 12)
			[
				P.companySettingsRead,
				P.homeDataCompletenessView,
				P.identityTenantsView,
				P.identityTenantsViewAudit,
				P.platformTenantsView
			].sort()
		);
	});

	it('platform.tenants.manage satisfies view, update and update_settings; users.manage the user actions', () => {
		const eff = effectivePermissions({
			permissions: [P.platformTenantsManage, P.platformUsersManage],
			isPlatform: true
		});
		for (const n of [
			P.identityTenantsView,
			P.identityTenantsUpdate,
			P.identityTenantsUpdateSettings,
			P.identityUsersView,
			P.identityUsersCreate,
			P.identityUsersUpdate,
			P.identityUsersDeactivate,
			P.identityUsersUpdatePermissions
		]) {
			expect(eff).toContain(n);
		}
		expect(eff).not.toContain(P.identityRolesCreate);
	});

	it('a platform-reserved name held by a NON-operator satisfies nothing', () => {
		expect(
			effectivePermissions({ permissions: [P.platformTenantsManage], isPlatform: false })
		).toEqual([]);
	});

	it('role create / update / manage are platform authority: no tenant-plane grant, tenant.admin or company super user holds them', () => {
		const names = [P.identityRolesCreate, P.identityRolesUpdate, P.identityRolesManage];
		const company = effectivePermissions({
			permissions: ['tenant.admin', ...names],
			isSuperUser: true
		});
		for (const n of names) expect(company).not.toContain(n);
		expect(company).toContain(P.identityRolesAssign);
		expect(company).toContain(P.identityRolesRevoke);
		const operator = effectivePermissions({
			permissions: [P.platformRolesManage],
			isPlatform: true
		});
		for (const n of names) expect(operator).toContain(n);
		const platformSuper = effectivePermissions({
			permissions: [],
			isSuperUser: true,
			isPlatform: true
		});
		for (const n of names) expect(platformSuper).toContain(n);
	});

	it('an impersonation session holds the role-management names through the company grants, and is not a platform operator', () => {
		const names = [P.identityRolesCreate, P.identityRolesUpdate, P.identityRolesManage];
		const session = effectivePermissions({
			permissions: ['tenant.admin'],
			isImpersonation: true
		});
		for (const n of names) expect(session).toContain(n);
		// a platform.* grant does not count for an impersonation token
		const viaPlatform = effectivePermissions({
			permissions: [P.platformRolesManage],
			isPlatform: true,
			isImpersonation: true
		});
		for (const n of names) expect(viaPlatform).not.toContain(n);
	});

	it('an admin-tier-only name held below the Administrator tier counts for nothing', () => {
		for (const name of catalog.admin_tier_only) {
			const held = { permissions: [name, 'tenant.admin'] };
			expect(effectivePermissions({ ...held, rank: catalog.admin_tier_rank + 1 })).not.toContain(
				name
			);
			expect(effectivePermissions({ ...held, rank: catalog.admin_tier_rank })).toContain(name);
		}
		expect(catalog.admin_tier_only.length).toBeGreaterThan(0);
	});

	it('an impersonation session has the company administrator reach and no platform authority', () => {
		const session = effectivePermissions(IMPERSONATION_CLAIMS);
		for (const reserved of PLATFORM_RESERVED) {
			if (reserved !== 'tenant.admin') expect(session).not.toContain(reserved);
		}
		for (const name of catalog.admin_tier_only) expect(session).toContain(name);
	});

	it('an unknown name is never satisfied', () => {
		expect(effectivePermissions({ permissions: ['made.up.name'] })).toEqual([]);
		expect(NO_PERMISSIONS.effective_permissions).toEqual([]);
	});
});

describe('go-personas: the seeded roles are their real grants', () => {
	it('Sales Executive: crm read + manage (no read_all, no assign), quotes and payments, tasks, inbox, elevation', () => {
		const eff = SALES_EXECUTIVE.effective_permissions;
		expect(eff).toEqual(
			expect.arrayContaining([
				P.crmLeadsRead,
				P.crmLeadsManage,
				P.ordersQuotationsManage,
				P.ordersPaymentsRecord,
				P.tasksManage,
				P.notificationsRead,
				P.identityMetaRequestPermissionElevation
			])
		);
		expect(eff).not.toContain(P.crmLeadsReadAll);
		expect(eff).not.toContain(P.crmLeadsAssign);
		expect(eff).not.toContain(P.ordersOrdersManage);
		expect(eff).not.toContain(P.identityUsersView);
		expect(SALES_EXECUTIVE.tier).toBe('user');
		expect(SALES_EXECUTIVE.rank).toBe(50);
	});

	it('Sales Manager: the team-scope crm set + unassigned pool, the full orders bundle, the directory views, approve; rank 20 = manager', () => {
		const eff = SALES_MANAGER.effective_permissions;
		expect(eff).not.toContain(P.crmLeadsReadAll);
		expect(eff).toEqual(
			expect.arrayContaining([
				P.crmLeadsAssign,
				P.crmLeadsReadTeam,
				P.crmLeadsReadUnassigned,
				P.ordersOrdersManage,
				P.identityUsersView,
				P.identityRolesView,
				P.identityRolesApprove
			])
		);
		expect(eff).not.toContain(P.identityUsersCreate);
		expect(SALES_MANAGER.tier).toBe('manager');
	});

	it('a persona with two roles takes the best rank and the union of grants', () => {
		const both = persona({ roles: ['Sales Executive', 'Team Lead'] });
		expect(both.rank).toBe(30);
		expect(both.tier).toBe('team_lead');
		expect(both.effective_permissions).toContain(P.identityRolesApprove);
		expect(both.effective_permissions).toContain(P.ordersQuotationsManage);
	});

	it('no company member holds the three role-management names (tenantPlaneMayHold); an operator and an impersonation session do', () => {
		const three = ['identity.roles.create', 'identity.roles.update', 'identity.roles.manage'];
		const asked = [...three, 'identity.roles.assign'];
		// owner (tenant.admin), and a company member with the names granted outright
		expect(OWNER.effective_permissions).not.toContain(three[0]);
		const granted = effectivePermissions({ permissions: three });
		for (const n of three) expect(granted).not.toContain(n);
		// a company super user
		const companySuper = effectivePermissions({ permissions: [], isSuperUser: true });
		for (const n of three) expect(companySuper).not.toContain(n);
		// assign / revoke are unchanged
		expect(OWNER.effective_permissions).toContain('identity.roles.assign');
		// platform-tenant staff keep them, through the platform equivalent or a super user
		const operator = effectivePermissions({
			permissions: [P.platformRolesManage],
			isPlatform: true
		});
		for (const n of asked) expect(operator).toContain(n);
		const platformStaffGrant = effectivePermissions({ permissions: three, isPlatform: true });
		for (const n of three) expect(platformStaffGrant).toContain(n);
		for (const n of three) expect(SUPER_USER.effective_permissions).toContain(n);
		// an impersonation session acts with the company's own grants and is not an operator
		const session = effectivePermissions({
			permissions: ['tenant.admin'],
			isPlatform: true,
			isImpersonation: true
		});
		for (const n of three) expect(session).toContain(n);
		expect(session).not.toContain(P.platformTenantsView);
	});

	it('Go Rank.Tier bands', () => {
		expect([0, 1, 10, 11, 20, 21, 30, 31, 99].map(tierOfRank)).toEqual([
			'owner',
			'admin',
			'admin',
			'manager',
			'manager',
			'team_lead',
			'team_lead',
			'user',
			'user'
		]);
	});
});
