/**
 * Go's permission catalogue, as far as the web checks it
 * (leadkart-go internal/common/permission/permission.go).
 *
 * The one place a permission name is spelled in the web's authorisation
 * code: components, nav config and guards say `P.crmLeadsRead`, never a
 * string. `tests/unit/features/auth/permissions.test.ts` fails when a name
 * here is not in the catalogue list (`roles/permissions-catalogue.ts`), and
 * (with a Go checkout) when that list drifts from Go's file at the commit
 * pinned in `src/lib/api/generated/SOURCE.json`.
 */
export const P = {
	// Meta. `tenant.admin` is never checked by the web: Go expands what it implies into
	// `effective_permissions`, so only the concrete names are tested.
	identityMetaRequestPermissionElevation: 'identity.meta.request_permission_elevation',

	// Platform operators.
	platformTenantsView: 'platform.tenants.view',
	platformTenantsCreate: 'platform.tenants.create',
	platformTenantsManage: 'platform.tenants.manage',
	platformTenantsOwnership: 'platform.tenants.ownership',
	platformUsersView: 'platform.users.view',
	platformUsersCreate: 'platform.users.create',
	platformUsersManage: 'platform.users.manage',
	platformRolesView: 'platform.roles.view',
	platformRolesManage: 'platform.roles.manage',
	platformImpersonationManage: 'platform.impersonation.manage',
	/** LeadKart staff: the supply console (contacts, uploads). Platform-reserved. */
	platformUnverifiedContactsManage: 'platform.unverified_contacts.manage',
	/** LeadKart staff: set a company's free lead allowance. Platform-reserved. */
	platformLeadEntitlementsManage: 'platform.lead_entitlements.manage',
	/** LeadKart staff: the marketplace catalogue and its tiers. Platform-reserved. */
	platformMarketplaceCatalogueManage: 'platform.marketplace_catalogue.manage',
	/** The platform-access trail (what LeadKart staff did inside companies). Platform-reserved. */
	platformAuditView: 'platform.audit.view',

	// Tenants (tenant-lifecycle names are platform-reserved: Go never implies them).
	identityTenantsView: 'identity.tenants.view',
	identityTenantsViewAudit: 'identity.tenants.view_audit',
	identityTenantsUpdate: 'identity.tenants.update',
	identityTenantsUpdateSettings: 'identity.tenants.update_settings',
	identityTenantsSuspend: 'identity.tenants.suspend',
	identityTenantsActivate: 'identity.tenants.activate',

	// Company settings (the commerce policy). `manage` changes the ordinary rules, `tax.manage` the tax,
	// document and compliance ones (Go: each option names which); both are Administrator tier or above.
	companySettingsRead: 'company_settings.read',
	companySettingsManage: 'company_settings.manage',
	companySettingsTaxManage: 'company_settings.tax.manage',

	// Users.
	identityUsersView: 'identity.users.view',
	identityUsersCreate: 'identity.users.create',
	// The bulk team import (Administrator tier only, as create): it adds members too.
	identityUsersImport: 'identity.users.import',
	identityUsersUpdate: 'identity.users.update',
	identityUsersDeactivate: 'identity.users.deactivate',
	identityUsersReactivate: 'identity.users.reactivate',
	identityUsersUnlock: 'identity.users.unlock',
	identityUsersUpdatePermissions: 'identity.users.update_permissions',
	identityUsersEmploymentManage: 'identity.users.employment.manage',

	// People: workdays and attendance.
	peopleAttendanceRecord: 'people.attendance.record',
	peopleAttendanceReadTeam: 'people.attendance.read_team',
	peopleAttendanceReadAll: 'people.attendance.read_all',
	peopleAttendanceManage: 'people.attendance.manage',
	peopleAttendanceManageAll: 'people.attendance.manage_all',
	peopleAttendanceExport: 'people.attendance.export',
	peopleLeaveApply: 'people.leave.apply',
	peopleLeaveReadTeam: 'people.leave.read_team',
	peopleLeaveReadAll: 'people.leave.read_all',
	peopleLeaveApprove: 'people.leave.approve',
	peopleLeaveApproveAll: 'people.leave.approve_all',
	peopleConfigure: 'people.configure',
	peopleReportsSubmit: 'people.reports.submit',
	peopleReportsReadTeam: 'people.reports.read_team',
	peopleReportsReadAll: 'people.reports.read_all',
	peopleReportsReview: 'people.reports.review',
	peopleReportsExport: 'people.reports.export',
	peopleReviewsReadTeam: 'people.reviews.read_team',
	peopleReviewsReadAll: 'people.reviews.read_all',
	peopleReviewsWrite: 'people.reviews.write',

	// Roles.
	identityRolesView: 'identity.roles.view',
	identityRolesCreate: 'identity.roles.create',
	identityRolesUpdate: 'identity.roles.update',
	identityRolesManage: 'identity.roles.manage',
	identityRolesAssign: 'identity.roles.assign',
	identityRolesRevoke: 'identity.roles.revoke',
	identityRolesApprove: 'identity.roles.approve',

	// CRM.
	crmLeadsRead: 'crm.leads.read',
	/** The workbook importer's customers kind (ADR 0081, Administrator tier): its bulk route, retry and inbox rows. */
	crmCustomersImport: 'crm.customers.import',
	crmLeadsReadTeam: 'crm.leads.read_team',
	crmLeadsReadAll: 'crm.leads.read_all',
	/** The unassigned pool: leads with no assignee (ADR 0076 V5). Widens `crm.leads.read` only. */
	crmLeadsReadUnassigned: 'crm.leads.read_unassigned',
	crmLeadsAssign: 'crm.leads.assign',
	crmLeadsManage: 'crm.leads.manage',
	/** Import the company's leads and their follow-ups (admin tier). */
	crmLeadsImport: 'crm.leads.import',
	crmLeadSettingsManage: 'crm.lead_settings.manage',
	crmLeadsExport: 'crm.leads.export',

	// Marketplace (tenant plane since 2026-12-17: Go moved the routes out of /platform).
	marketplaceLeadsBrowse: 'marketplace.leads.browse',
	marketplaceLeadsPurchase: 'marketplace.leads.purchase',
	marketplacePurchasesRead: 'marketplace.purchases.read',
	marketplaceWalletRead: 'marketplace.wallet.read',
	/** How a company hands out new leads (the Rules view of Leads). */
	crmDistributionRulesManage: 'crm.distribution_rules.manage',

	// Orders.
	ordersQuotationsRead: 'orders.quotations.read',
	ordersQuotationsReadTeam: 'orders.quotations.read_team',
	ordersQuotationsReadAll: 'orders.quotations.read_all',
	ordersQuotationsManage: 'orders.quotations.manage',
	ordersOrdersRead: 'orders.orders.read',
	ordersOrdersReadTeam: 'orders.orders.read_team',
	ordersOrdersReadAll: 'orders.orders.read_all',
	ordersOrdersManage: 'orders.orders.manage',
	ordersOrdersExport: 'orders.orders.export',
	ordersInvoicesRead: 'orders.invoices.read',
	ordersInvoicesExport: 'orders.invoices.export',
	ordersPaymentsRead: 'orders.payments.read',
	ordersPaymentsRecord: 'orders.payments.record',
	ordersPaymentsExport: 'orders.payments.export',
	/** Sets the monthly sales targets of the members under the caller (never their own). */
	ordersTargetsManage: 'orders.targets.manage',
	// Discount and write-off approvals (Go: orders.approval_requests). The decide routes check the kind's approve
	// permission themselves; the web shows the boxes by it.
	ordersDiscountsApprove: 'orders.discounts.approve',
	ordersWriteOffsManage: 'orders.write_offs.manage',
	ordersWriteOffsApprove: 'orders.write_offs.approve',
	// Type a quotation line's rate instead of a discount, where the company allows it (pricing.rate_override).
	ordersQuotationsOverrideRate: 'orders.quotations.override_rate',
	ordersSchemesManage: 'orders.schemes.manage',
	ordersPriceListsRead: 'orders.price_lists.read',
	ordersPriceListsWrite: 'orders.price_lists.write',
	ordersQuotationsExport: 'orders.quotations.export',
	ordersCreditManage: 'orders.credit.manage',
	ordersCreditOverride: 'orders.credit.override',
	ordersChequesReconcile: 'orders.cheques.reconcile',
	// The workbook importer (ADR 0081, Administrator tier only): customer accounts and opening bills, and their Import inbox.
	ordersCustomersImport: 'orders.customers.import',

	// Inventory.
	inventoryCatalogRead: 'inventory.catalog.read',
	inventoryCatalogManage: 'inventory.catalog.manage',
	// The workbook importer (ADR 0081, Administrator tier only): products and batches, and their Import inbox.
	inventoryCatalogImport: 'inventory.catalog.import',
	inventoryCatalogExport: 'inventory.catalog.export',
	inventoryStockRead: 'inventory.stock.read',
	inventoryStockManage: 'inventory.stock.manage',
	inventoryStockExport: 'inventory.stock.export',
	inventoryStockApprove: 'inventory.stock.approve',
	inventoryStockBlock: 'inventory.stock.block',
	inventoryStockUnblock: 'inventory.stock.unblock',

	// Dispatch.
	dispatchRead: 'dispatch.consignment_notes.read',
	dispatchManage: 'dispatch.consignment_notes.manage',

	// Purchase (the supplier side: orders, goods in, bills, payments, packing material, job work).
	purchaseSuppliersRead: 'purchase.suppliers.read',
	purchaseSuppliersManage: 'purchase.suppliers.manage',
	// The workbook importer (ADR 0081, Administrator tier only): suppliers, and their Import inbox.
	purchaseSuppliersImport: 'purchase.suppliers.import',
	purchaseSuppliersExport: 'purchase.suppliers.export',
	purchaseOrdersRead: 'purchase.orders.read',
	purchaseOrdersManage: 'purchase.orders.manage',
	purchaseOrdersExport: 'purchase.orders.export',
	purchaseReceiptsManage: 'purchase.receipts.manage',
	purchaseReceiptsDirect: 'purchase.receipts.direct',
	purchaseBillsRead: 'purchase.bills.read',
	purchaseBillsManage: 'purchase.bills.manage',
	/** Releases a bill held for a rate variance: the checker's step, never the member who entered the bill. */
	purchaseBillsAcceptVariance: 'purchase.bills.accept_variance',
	purchaseBillsExport: 'purchase.bills.export',
	purchasePaymentsRead: 'purchase.payments.read',
	purchasePaymentsRecord: 'purchase.payments.record',
	purchasePaymentsExport: 'purchase.payments.export',
	purchaseMaterialsRead: 'purchase.materials.read',
	purchaseMaterialsManage: 'purchase.materials.manage',
	purchaseMaterialsExport: 'purchase.materials.export',
	purchaseJobworkRead: 'purchase.jobwork.read',
	purchaseJobworkManage: 'purchase.jobwork.manage',
	purchaseJobworkExport: 'purchase.jobwork.export',

	// Tasks.
	tasksRead: 'tasks.work_items.read',
	tasksReadTeam: 'tasks.work_items.read_team',
	tasksReadAll: 'tasks.work_items.read_all',
	tasksManage: 'tasks.work_items.manage',
	tasksReassign: 'tasks.work_items.reassign',
	tasksAssignOutsideTeam: 'tasks.work_items.assign_outside_team',

	// Notifications.
	notificationsRead: 'notifications.inbox.read',
	notificationsManage: 'notifications.inbox.manage',

	// Home. "Complete your data" (GET /data-completeness): company-wide counts, so Go gives it to the full-scope roles
	// only (tenant.admin implies it).
	homeDataCompletenessView: 'home.data_completeness.view',
	reportsGstView: 'reports.gst.view',
	reportsGstExport: 'reports.gst.export',
	reportsPurchaseView: 'reports.purchase.view',
	reportsPurchaseExport: 'reports.purchase.export',
	reportsSalesView: 'reports.sales.view',
	reportsSalesExport: 'reports.sales.export',
	reportsStockView: 'reports.stock.view',
	reportsStockExport: 'reports.stock.export',
	reportsDispatchView: 'reports.dispatch.view',
	reportsDispatchExport: 'reports.dispatch.export',
	reportsCrmView: 'reports.crm.view',
	reportsCrmExport: 'reports.crm.export',
	reportsPerformanceView: 'reports.performance.view',
	reportsPerformanceViewTeam: 'reports.performance.view_team',
	reportsPerformanceExport: 'reports.performance.export',
	reportsLeaderboardView: 'reports.leaderboard.view',
	reportsGrowthView: 'reports.growth.view',
	reportsMarketplaceView: 'reports.marketplace.view',
	reportsMarketplaceExport: 'reports.marketplace.export',
	analyticsActivityTargetsManage: 'analytics.activity_targets.manage'
} as const;

/**
 * The Administrator tier ends at rank 10 (the API's `Capabilities.tier` band: owner 0, admin 1-10, manager 11-20,
 * team lead 21-30, user 31-99). Go refuses `identity.users.create` to a role or member BELOW it
 * (`admin_tier_required`). This only decides what an editor does not OFFER; Go stays the enforcer.
 */
const ADMIN_TIER_MAX_RANK = 10;
export const isBelowAdminTier = (rank: number): boolean => rank > ADMIN_TIER_MAX_RANK;

export type Permission = (typeof P)[keyof typeof P];

/**
 * While an operator acts in another tenant (X-Tenant-Id set) Go answers:
 *   - `tenant_scope_read_only` to every WRITE of the tenant plane: every route Go honours the header on
 *     and does not mark `TenantScopeWritable` (`authn/tenant_scope.go` `preLookupRefusal`). Only identity
 *     routes are writable (`SCOPE_WRITABLE_MODULES`) and only the platform-wide and own-inbox groups ignore
 *     the header (`SCOPE_IGNORED_MODULES`, `authn/scope_policy.go`), so the tenant plane is every other
 *     module (crm, orders, inventory, purchase, company settings, ...), derived, never listed;
 *   - 403 `forbidden` to every READ of the tenant plane for a
 *     NON-super operator (a tenant-plane grant never counts in another tenant; only a platform
 *     equivalent does, which `ACTION` lists name: `companySettingsRead` and `dataCompletenessView`
 *     are the tenant-plane reads Go opens so): only a super user reads the rest in another tenant;
 *   - `tenant_scope_not_supported` to the permission-request routes and lead purchase;
 *   - 403 to an `identity.*` gate unless the caller is a super user or holds the `platform.*`
 *     equivalent: `effective_permissions` is Go's projection in the caller's OWN tenant, and an
 *     own-tenant `identity.*` name (implied by `tenant.admin`, or granted) does not count in a
 *     foreign one. The tenant-lifecycle names are platform-reserved
 *     (only an operator holds them, Go never implies them) and are not tenant-plane gates, so they
 *     are left alone.
 * A permission blocked here is not usable in tenant context even when the operator holds it.
 *
 * `isSuperUser` is one of the TWO places the web looks at that flag, because it is Go's literal rule for
 * those reads (the `is_super_user` of the caller's own capabilities); the other is Go's rule that only a
 * super user acts on a super-admin member from outside the company (`users/member-permissions`
 * `superUser`). Nowhere else is it an authorisation input.
 */
/** The modules whose routes Go marks `TenantScopeWritable` (pinned against Go in `permissions.test.ts`). */
export const SCOPE_WRITABLE_MODULES: ReadonlySet<string> = new Set(['identity']);
/** The permission modules of Go's header-ignoring route groups (`scopeIgnoreTable`; pinned the same way). */
export const SCOPE_IGNORED_MODULES: ReadonlySet<string> = new Set(['platform', 'notifications']);
const PLATFORM_RESERVED_IDENTITY: ReadonlySet<string> = new Set([
	P.identityTenantsSuspend,
	P.identityTenantsActivate
]);
const SCOPE_UNSUPPORTED: ReadonlySet<string> = new Set([
	P.identityMetaRequestPermissionElevation,
	P.identityRolesApprove,
	P.marketplaceLeadsPurchase
]);

export function isBlockedInTenantContext(permission: string, isSuperUser = false): boolean {
	if (SCOPE_UNSUPPORTED.has(permission)) return true;
	const parts = permission.split('.');
	const module = parts[0] ?? '';
	const action = parts[parts.length - 1];
	if (SCOPE_WRITABLE_MODULES.has(module))
		return !isSuperUser && !PLATFORM_RESERVED_IDENTITY.has(permission);
	if (SCOPE_IGNORED_MODULES.has(module)) return false;
	// the tenant plane: read-only under X-Tenant-Id
	const isRead = action === 'read' || action === 'read_all' || action === 'view';
	return isRead ? !isSuperUser : true;
}

/**
 * What each identity action needs, as an any-of list, straight from Go's route gates
 * (`internal/identity/ports/http.go`). Go satisfies an `identity.*` gate with the matching
 * `platform.*` equivalents for operators (ADR 0068), and an operator acting in a tenant holds
 * only the `platform.*` names, so a list carries both. In a tenant context the `identity.*` names
 * are subtracted (`isBlockedInTenantContext`: they are the caller's OWN-tenant projection) and the
 * `platform.*` alternative decides; at home Go's projection decides. No tier, rank or role test. A permitted caller can still be refused per target
 * (`insufficient_rank`, `grant_exceeds_authority`, ...): the UI shows the action and renders
 * Go's refusal.
 *
 * Use as `session.canAny(...ACTION.userCreate)`; the server side checks a single route's
 * permission with `authoriseAction`.
 */
export const ACTION = {
	/** List / read members (also the roster behind a role's member count). */
	userView: [P.identityUsersView, P.platformUsersView, P.platformUsersManage],
	userCreate: [P.identityUsersCreate, P.platformUsersCreate, P.platformUsersManage],
	/** The bulk team import (`POST /users/bulk`, the import log): Go's gate names the same operator equivalents as create. */
	userImport: [P.identityUsersImport, P.platformUsersCreate, P.platformUsersManage],
	/** Profile edit, set / remove manager. */
	userEmployment: [P.identityUsersEmploymentManage],
	userUpdate: [P.identityUsersUpdate, P.platformUsersManage],
	userDeactivate: [P.identityUsersDeactivate, P.platformUsersManage],
	userReactivate: [P.identityUsersReactivate, P.platformUsersManage],
	/** Bringing a member back as LeadKart staff inside a company (an operator scope): the company's own permission is not enough. */
	userReactivateAsStaff: [P.platformUsersManage],
	/** Changing who owns a company from outside it (Go: `ownership_authority_required`): reactivating an owner included. */
	tenantOwnership: [P.platformTenantsOwnership],
	userOverrides: [P.identityUsersUpdatePermissions, P.platformUsersManage],
	roleAssign: [P.identityRolesAssign, P.platformRolesManage],
	roleRevoke: [P.identityRolesRevoke, P.platformRolesManage],
	roleCreate: [P.identityRolesCreate, P.platformRolesManage],
	/** Rename / re-level, permissions replace / grant / revoke, parent. */
	roleUpdate: [P.identityRolesUpdate, P.platformRolesManage],
	roleDelete: [P.identityRolesManage, P.platformRolesManage],
	/**
	 * Read the company's commerce policy (Go C5-2): an operator who may view the company reads it inside its scope, the
	 * one tenant-plane read Go opens to platform names besides what its data misses. Pinned to Go's `platformEquivalents`.
	 */
	companySettingsRead: [P.companySettingsRead, P.platformTenantsView, P.platformTenantsManage],
	/** Read what the company's data misses (Go: importer Task 12): the same operator equivalents. */
	dataCompletenessView: [
		P.homeDataCompletenessView,
		P.platformTenantsView,
		P.platformTenantsManage
	],
	/** Submit a permission request (own tenant only: Go refuses the route in tenant context). */
	requestSubmit: [P.identityMetaRequestPermissionElevation],

	// Business modules, straight from Go's route gates (crm/ports/http.go, orders/ports/http.go,
	// inventory/ports/http.go). In an operator's tenant context every one of them is blocked (writes
	// answer `tenant_scope_read_only`), which `session.canAny` already subtracts: the buttons go.
	/** Stage, temperature, log call, convert, lose, reminders. */
	leadManage: [P.crmLeadsManage],
	/** Reassign a lead. */
	leadAssign: [P.crmLeadsAssign],
	/** Read leads (the handover page lists a leaver's before moving them). */
	leadRead: [P.crmLeadsRead],
	/** Reassign tasks (one, bulk, handover). */
	taskReassign: [P.tasksReassign],
	/** Pick who a new task or series is for: Go bounds who (own team, `tasks.work_items.assign_outside_team` for others). */
	taskGive: [P.tasksManage, P.tasksReassign],
	/** Read tasks (the handover page lists a leaver's before moving them). */
	taskRead: [P.tasksRead],
	/** Revise / approve / reject a quotation. */
	quotationManage: [P.ordersQuotationsManage],
	/** Confirm, pack, invoice, cancel, complete, credit notes. */
	orderManage: [P.ordersOrdersManage],
	paymentRecord: [P.ordersPaymentsRecord],
	dispatchManage: [P.dispatchManage],
	catalogManage: [P.inventoryCatalogManage],
	stockManage: [P.inventoryStockManage]
} as const satisfies Record<string, readonly string[]>;
