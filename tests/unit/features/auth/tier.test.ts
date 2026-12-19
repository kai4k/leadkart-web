/**
 * The web's one permission rule: `can(p)` is true iff `p` is in
 * `capabilities.effective_permissions` (Go computes that list). Nothing else
 * authorises: not `is_super_user`, not `is_platform`, not `tenant.admin`, not
 * tier or rank. The only subtraction is Go's tenant-context refusals.
 */
import { describe, expect, it } from 'vitest';
import { can, canAny, type Capabilities } from '#lib/features/auth/capabilities.ts';
import { P, isBlockedInTenantContext } from '#lib/features/auth/permissions.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { CapabilitiesDto } from '../../../../src/lib/api/generated/openapi-zod.ts';

function caps(overrides: Partial<Capabilities> = {}): Capabilities {
	return fake(
		CapabilitiesDto,
		{
			is_platform: false,
			is_super_user: false,
			permissions: [],
			effective_permissions: [],
			roles: [],
			rank: 99,
			tier: 'user',
			...overrides
		},
		{ seed: 'tier-capabilities' }
	);
}

describe('can', () => {
	it('is false without capabilities (not yet resolved / signed out)', () => {
		expect(can(undefined, P.identityUsersView)).toBe(false);
		expect(can(null, P.identityUsersView)).toBe(false);
	});

	it('is true exactly when the name is in effective_permissions', () => {
		const c = caps({ effective_permissions: [P.identityUsersView] });
		expect(can(c, P.identityUsersView)).toBe(true);
		expect(can(c, P.identityUsersCreate)).toBe(false);
	});

	it('does NOT read the JWT `permissions` list', () => {
		expect(can(caps({ permissions: [P.crmLeadsRead] }), P.crmLeadsRead)).toBe(false);
	});

	it('applies no tenant.admin implication of its own', () => {
		const c = caps({ permissions: ['tenant.admin'], effective_permissions: ['tenant.admin'] });
		expect(can(c, P.identityUsersView)).toBe(false);
		expect(can(c, P.crmLeadsRead)).toBe(false);
	});

	it('applies no super-user shortcut', () => {
		expect(can(caps({ is_super_user: true }), P.crmLeadsRead)).toBe(false);
		expect(can(caps({ is_super_user: true }), P.platformTenantsView)).toBe(false);
	});

	it('applies no platform shortcut: is_platform alone grants no platform.* name', () => {
		const c = caps({ is_platform: true, tenant_slug: 'platform' });
		expect(can(c, P.platformTenantsView)).toBe(false);
		expect(
			can(caps({ ...c, effective_permissions: [P.platformTenantsView] }), P.platformTenantsView)
		).toBe(true);
	});

	it('never authorises on tier or rank', () => {
		const owner = caps({ tier: 'owner', rank: 0 });
		expect(can(owner, P.identityUsersView)).toBe(false);
		expect(can(owner, P.crmLeadsManage)).toBe(false);
	});
});

describe('canAny', () => {
	const c = caps({ effective_permissions: [P.ordersQuotationsRead] });
	it('is true when any listed name is held', () => {
		expect(canAny(c, [P.ordersOrdersRead, P.ordersQuotationsRead])).toBe(true);
	});
	it('is false when none is held, or the list is empty, or caps are missing', () => {
		expect(canAny(c, [P.ordersOrdersRead, P.ordersOrdersManage])).toBe(false);
		expect(canAny(c, [])).toBe(false);
		expect(canAny(null, [P.ordersQuotationsRead])).toBe(false);
	});
});

describe('tenant context (Go tenant_scope_read_only / tenant_scope_not_supported)', () => {
	it('blocks writes of crm / orders / inventory / dispatch / tasks for everyone; reads only for a non-super operator', () => {
		for (const name of [
			P.crmLeadsManage,
			P.crmLeadsAssign,
			P.ordersOrdersManage,
			P.ordersQuotationsManage,
			P.ordersPaymentsRecord,
			P.inventoryCatalogManage,
			P.inventoryStockManage,
			P.dispatchManage,
			P.tasksManage,
			P.tasksReassign
		])
			expect(isBlockedInTenantContext(name), name).toBe(true);
		for (const name of [
			P.crmLeadsRead,
			P.crmLeadsReadAll,
			P.ordersOrdersRead,
			P.ordersInvoicesRead,
			P.ordersPaymentsRead,
			P.inventoryCatalogRead,
			P.inventoryStockRead,
			P.dispatchRead,
			P.tasksRead,
			P.tasksReadAll
		])
			expect(isBlockedInTenantContext(name, true), name).toBe(false); // super user reads
		for (const name of [P.crmLeadsRead, P.ordersOrdersRead, P.inventoryCatalogRead, P.tasksReadAll])
			expect(isBlockedInTenantContext(name), name).toBe(true); // non-super operator: Go 403
		// the marketplace names are the tenant plane now: reads are the super user's, never a platform case
		expect(isBlockedInTenantContext(P.marketplaceWalletRead)).toBe(true);
		expect(isBlockedInTenantContext(P.marketplaceWalletRead, true)).toBe(false);
		expect(isBlockedInTenantContext(P.marketplacePurchasesRead, true)).toBe(false);
	});

	it('blocks every tenant-plane write, purchase and company settings included; their reads only for a non-super operator', () => {
		for (const name of [
			P.purchaseSuppliersManage,
			P.purchaseSuppliersImport,
			P.purchaseOrdersManage,
			P.purchaseBillsManage,
			P.purchasePaymentsRecord,
			P.inventoryCatalogImport,
			P.crmCustomersImport,
			P.ordersCustomersImport,
			P.companySettingsManage,
			P.companySettingsTaxManage
		]) {
			expect(isBlockedInTenantContext(name), name).toBe(true);
			expect(isBlockedInTenantContext(name, true), name).toBe(true);
		}
		for (const name of [P.purchaseSuppliersRead, P.purchaseBillsRead, P.companySettingsRead]) {
			expect(isBlockedInTenantContext(name), name).toBe(true);
			expect(isBlockedInTenantContext(name, true), name).toBe(false);
		}
	});

	it('blocks permission requests and marketplace purchase', () => {
		expect(isBlockedInTenantContext(P.identityMetaRequestPermissionElevation)).toBe(true);
		expect(isBlockedInTenantContext(P.identityRolesApprove)).toBe(true);
		expect(isBlockedInTenantContext(P.marketplaceLeadsPurchase)).toBe(true);
	});

	it('blocks every identity.* name for a non-super caller: in a foreign tenant Go counts only the platform.* equivalent', () => {
		for (const name of [
			P.identityUsersView,
			P.identityUsersCreate,
			P.identityUsersUpdate,
			P.identityUsersDeactivate,
			P.identityUsersUpdatePermissions,
			P.identityRolesView,
			P.identityRolesCreate,
			P.identityRolesUpdate,
			P.identityRolesManage,
			P.identityRolesAssign,
			P.identityRolesRevoke,
			P.identityTenantsView,
			P.identityTenantsUpdate,
			P.identityTenantsUpdateSettings
		])
			expect(isBlockedInTenantContext(name), name).toBe(true);
	});

	it('a super user keeps the identity.* names (Go satisfies everything for a super user)', () => {
		for (const name of [P.identityUsersCreate, P.identityRolesCreate, P.identityTenantsUpdate])
			expect(isBlockedInTenantContext(name, true), name).toBe(false);
	});

	it('leaves the platform names, the platform-reserved lifecycle names and notifications alone', () => {
		for (const name of [
			P.platformUsersManage,
			P.platformRolesManage,
			P.platformTenantsManage,
			P.platformTenantsOwnership,
			P.identityTenantsSuspend,
			P.identityTenantsActivate,
			P.notificationsManage
		])
			expect(isBlockedInTenantContext(name), name).toBe(false);
	});

	it('can() only subtracts in tenant context, never adds', () => {
		const c = caps({
			is_super_user: true,
			effective_permissions: [P.crmLeadsManage, P.crmLeadsRead]
		});
		expect(can(c, P.crmLeadsManage)).toBe(true);
		expect(can(c, P.crmLeadsManage, true)).toBe(false);
		expect(can(c, P.crmLeadsRead, true)).toBe(true);
		expect(canAny(c, [P.crmLeadsManage], true)).toBe(false);
		expect(can(c, P.crmLeadsAssign, true)).toBe(false);
	});

	it('a non-super operator loses the reads too: Go answers 403 for them under the scope header', () => {
		const c = caps({
			is_platform: true,
			effective_permissions: [P.crmLeadsRead, P.ordersOrdersRead, P.inventoryCatalogRead]
		});
		expect(can(c, P.crmLeadsRead)).toBe(true);
		expect(can(c, P.crmLeadsRead, true)).toBe(false);
		expect(can(c, P.ordersOrdersRead, true)).toBe(false);
		expect(can(c, P.inventoryCatalogRead, true)).toBe(false);
	});
});
