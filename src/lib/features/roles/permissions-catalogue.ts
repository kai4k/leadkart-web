/**
 * Frontend mirror of the backend's IdentityPermissions catalogue
 * (internal/common/permission/permission.go) — every name Go
 * recognises, nothing else.
 *
 * `tests/unit/features/auth/permissions.test.ts` compares this list with
 * Go's file at the commit pinned in src/lib/api/generated/SOURCE.json
 * (skipped, with a notice, when no Go checkout is present) and checks that
 * every name in the web's `P` map is here. When the backend ships
 * GET /v1/permissions, replace this with a runtime fetch.
 *
 * Each permission has:
 *   - name: the wire identifier (e.g. "identity.users.view")
 *   - description: human-readable, shown in Tooltip on hover
 *   - group: top-level namespace for tree grouping
 */
export type PermissionCatalogueEntry = {
	name: string;
	description: string;
	group: string;
};

export const PERMISSION_CATALOGUE: ReadonlyArray<PermissionCatalogueEntry> = [
	// --- Meta ---
	{ name: 'tenant.admin', description: 'Holder is a tenant administrator', group: 'meta' },
	{
		name: 'identity.meta.request_permission_elevation',
		description: 'Ask a manager for more permissions',
		group: 'meta'
	},

	// --- Platform (cross-tenant operator) ---
	{ name: 'platform.tenants.view', description: 'Read any tenant', group: 'platform' },
	{ name: 'platform.tenants.create', description: 'Register a new tenant', group: 'platform' },
	{
		name: 'platform.tenants.manage',
		description: 'Edit any tenant (profile, statutory, settings)',
		group: 'platform'
	},
	{
		name: 'platform.tenants.ownership',
		description: 'Change who owns a tenant (owner role, tenant.admin, owner deactivation)',
		group: 'platform'
	},
	{ name: 'platform.users.view', description: 'Read any Person record', group: 'platform' },
	{ name: 'platform.users.create', description: 'Create platform users', group: 'platform' },
	{
		name: 'platform.users.manage',
		description: 'Edit, globally suspend and lift persons',
		group: 'platform'
	},
	{ name: 'platform.roles.view', description: 'Read platform-tenant roles', group: 'platform' },
	{ name: 'platform.roles.manage', description: 'Manage platform-tenant roles', group: 'platform' },
	{
		name: 'platform.impersonation.manage',
		description: 'Open, list and end impersonation sessions',
		group: 'platform'
	},
	{
		name: 'platform.unverified_contacts.manage',
		description: 'Run the unverified-contact verification pipeline',
		group: 'platform'
	},
	{
		name: 'platform.audit.view',
		description: 'Read what LeadKart staff did inside companies',
		group: 'platform'
	},
	{
		name: 'platform.lead_entitlements.manage',
		description: "Set a company's free lead allowance",
		group: 'platform'
	},
	{
		name: 'platform.marketplace_catalogue.manage',
		description: 'Run the marketplace catalogue and its tiers',
		group: 'platform'
	},

	// --- Marketplace (tenant plane) ---
	{
		name: 'marketplace.leads.browse',
		description: 'Browse verified leads on the marketplace',
		group: 'marketplace'
	},
	{
		name: 'marketplace.leads.purchase',
		description: 'Buy marketplace leads',
		group: 'marketplace'
	},
	{
		name: 'marketplace.purchases.read',
		description: "Read the company's marketplace purchases",
		group: 'marketplace'
	},
	{
		name: 'marketplace.wallet.read',
		description: "Read the company's lead allowance and statement",
		group: 'marketplace'
	},

	// --- Identity (tenant-scoped) ---
	{ name: 'identity.tenants.view', description: "View own tenant's settings", group: 'identity' },
	{
		name: 'identity.tenants.view_audit',
		description: "View own tenant's audit trail",
		group: 'identity'
	},
	{
		name: 'identity.tenants.update',
		description: 'Update profile / contact / statutory',
		group: 'identity'
	},
	{
		name: 'identity.tenants.update_settings',
		description: 'Update password policy and security settings',
		group: 'identity'
	},
	{
		name: 'identity.tenants.suspend',
		description: 'Suspend a tenant (platform operators)',
		group: 'identity'
	},
	{
		name: 'identity.tenants.activate',
		description: 'Lift a tenant suspension (platform operators)',
		group: 'identity'
	},

	{ name: 'identity.users.view', description: 'List + view team members', group: 'identity' },
	{ name: 'identity.users.create', description: 'Invite new members', group: 'identity' },
	{
		name: 'identity.users.import',
		description: 'Import team members from a file',
		group: 'identity'
	},
	{ name: 'identity.users.update', description: 'Edit profile / set manager', group: 'identity' },
	{
		name: 'identity.users.deactivate',
		description: 'Switch off or mark a member as left',
		group: 'identity'
	},
	{
		name: 'identity.users.reactivate',
		description: 'Activate or reactivate a member',
		group: 'identity'
	},
	{ name: 'identity.users.unlock', description: 'Clear login lockouts', group: 'identity' },
	{
		name: 'identity.users.update_permissions',
		description: 'Override role-default permissions per user',
		group: 'identity'
	},

	{
		name: 'identity.users.employment.manage',
		description: 'Set joining date and employment type',
		group: 'identity'
	},

	{ name: 'identity.roles.view', description: 'List + view roles', group: 'identity' },
	{ name: 'identity.roles.create', description: 'Create custom roles', group: 'identity' },
	{
		name: 'identity.roles.update',
		description: 'Edit role names + permissions',
		group: 'identity'
	},
	{ name: 'identity.roles.manage', description: 'Delete roles', group: 'identity' },
	{ name: 'identity.roles.assign', description: 'Assign a role to a user', group: 'identity' },
	{ name: 'identity.roles.revoke', description: 'Remove a role from a user', group: 'identity' },
	{
		name: 'identity.roles.approve',
		description: 'Approve permission-elevation requests from direct reports',
		group: 'identity'
	},

	// --- CRM ---
	{
		name: 'crm.customers.import',
		description: 'Import customers from a workbook',
		group: 'crm'
	},
	{
		name: 'crm.leads.import',
		description: 'Import leads and their follow-ups from a workbook',
		group: 'crm'
	},
	{
		name: 'crm.distribution_rules.manage',
		description: 'Set how new leads are handed out',
		group: 'crm'
	},
	{ name: 'crm.leads.read', description: 'View assigned leads', group: 'crm' },
	{
		name: 'crm.leads.read_team',
		description: 'View your own leads and those of everyone under you',
		group: 'crm'
	},
	{ name: 'crm.leads.read_all', description: 'View every lead in the tenant', group: 'crm' },
	{
		name: 'crm.leads.read_unassigned',
		description: 'View leads that have no assignee yet, and assign them',
		group: 'crm'
	},
	{ name: 'crm.leads.assign', description: 'Assign leads to members', group: 'crm' },
	{
		name: 'crm.lead_settings.manage',
		description: 'Change lead settings: custom fields and the web enquiry form',
		group: 'crm'
	},
	{ name: 'crm.campaigns.manage', description: 'Run lead campaigns', group: 'crm' },
	{
		name: 'crm.leads.manage',
		description: 'Move, call, convert and lose leads; set reminders',
		group: 'crm'
	},
	{
		name: 'crm.leads.export',
		description: 'Download the leads you can view as a file',
		group: 'crm'
	},

	// --- Inventory ---
	{ name: 'inventory.catalog.read', description: 'View the product catalogue', group: 'inventory' },
	{
		name: 'inventory.catalog.manage',
		description: 'Create, edit and delete products',
		group: 'inventory'
	},
	{
		name: 'inventory.catalog.import',
		description: 'Import products and batches from a workbook',
		group: 'inventory'
	},
	{
		name: 'inventory.catalog.export',
		description: 'Download the product catalogue as a file',
		group: 'inventory'
	},
	{
		name: 'inventory.stock.read',
		description: 'View batches and stock movements',
		group: 'inventory'
	},
	{
		name: 'inventory.stock.manage',
		description: 'Add batches and record stock movements',
		group: 'inventory'
	},
	{
		name: 'inventory.stock.approve',
		description: 'Approve stock in, stock out, write-offs and adjustments',
		group: 'inventory'
	},
	{
		name: 'inventory.stock.block',
		description: 'Block (recall) a batch from sale',
		group: 'inventory'
	},
	{
		name: 'inventory.stock.unblock',
		description: 'Put a blocked batch back on sale',
		group: 'inventory'
	},
	{
		name: 'inventory.stock.export',
		description: 'Download batches and stock movements as a file',
		group: 'inventory'
	},

	// --- Tasks ---
	{ name: 'tasks.work_items.read', description: 'View own tasks', group: 'tasks' },
	{
		name: 'tasks.work_items.read_team',
		description: 'View your own tasks and those of everyone under you',
		group: 'tasks'
	},
	{
		name: 'tasks.work_items.read_all',
		description: 'View every task in the company',
		group: 'tasks'
	},
	{ name: 'tasks.work_items.manage', description: 'Create and update own tasks', group: 'tasks' },
	{
		name: 'tasks.work_items.reassign',
		description: 'Move a task to another member',
		group: 'tasks'
	},
	{
		name: 'tasks.work_items.assign_outside_team',
		description: 'Give tasks to people outside your team',
		group: 'tasks'
	},

	// --- Dispatch ---
	{
		name: 'dispatch.consignment_notes.read',
		description: 'View consignment notes',
		group: 'dispatch'
	},
	{
		name: 'dispatch.consignment_notes.manage',
		description: 'Create consignment notes and drive carrier status',
		group: 'dispatch'
	},

	// --- Purchase ---
	{
		name: 'purchase.suppliers.read',
		description: 'View suppliers and manufacturers',
		group: 'purchase'
	},
	{
		name: 'purchase.suppliers.manage',
		description: 'Add and change suppliers and manufacturers',
		group: 'purchase'
	},
	{
		name: 'purchase.suppliers.import',
		description: 'Import suppliers from a workbook',
		group: 'purchase'
	},
	{
		name: 'purchase.suppliers.export',
		description: 'Download suppliers as a file',
		group: 'purchase'
	},
	{
		name: 'purchase.orders.read',
		description: 'View purchase orders and goods in',
		group: 'purchase'
	},
	{
		name: 'purchase.orders.manage',
		description: 'Make and place purchase orders',
		group: 'purchase'
	},
	{
		name: 'purchase.orders.export',
		description: 'Download purchase orders and goods in as a file',
		group: 'purchase'
	},
	{
		name: 'purchase.receipts.manage',
		description: 'Book goods in against a purchase order',
		group: 'purchase'
	},
	{
		name: 'purchase.receipts.direct',
		description: 'Book goods in without a purchase order',
		group: 'purchase'
	},
	{ name: 'purchase.bills.read', description: 'View supplier bills', group: 'purchase' },
	{
		name: 'purchase.bills.manage',
		description: 'Enter supplier bills and return goods to a supplier',
		group: 'purchase'
	},
	{
		name: 'purchase.bills.accept_variance',
		description: 'Release a supplier bill held for a rate difference (not one you entered)',
		group: 'purchase'
	},
	{
		name: 'purchase.bills.export',
		description: 'Download supplier bills as a file',
		group: 'purchase'
	},
	{
		name: 'purchase.payments.read',
		description: 'View supplier payments and what is payable',
		group: 'purchase'
	},
	{ name: 'purchase.payments.record', description: 'Pay a supplier', group: 'purchase' },
	{
		name: 'purchase.payments.export',
		description: 'Download supplier payments and what is payable as a file',
		group: 'purchase'
	},
	{ name: 'purchase.materials.read', description: 'View packing material', group: 'purchase' },
	{
		name: 'purchase.materials.manage',
		description: 'Add packing material and adjust its stock',
		group: 'purchase'
	},
	{
		name: 'purchase.materials.export',
		description: 'Download packing material as a file',
		group: 'purchase'
	},
	{
		name: 'purchase.jobwork.read',
		description: 'View job-work challans, balances and the ITC-04 return',
		group: 'purchase'
	},
	{
		name: 'purchase.jobwork.manage',
		description: 'Send material to a job worker and receive it back',
		group: 'purchase'
	},
	{
		name: 'purchase.jobwork.export',
		description: 'Download the ITC-04 return as a file',
		group: 'purchase'
	},

	// --- Orders ---
	{ name: 'orders.quotations.read', description: 'View quotations', group: 'orders' },
	{
		name: 'orders.quotations.read_team',
		description: 'View quotations on your own leads and those of everyone under you',
		group: 'orders'
	},
	{
		name: 'orders.quotations.read_all',
		description: 'View every quotation in the company',
		group: 'orders'
	},
	{
		name: 'orders.quotations.manage',
		description: 'Create, revise, approve and reject quotations',
		group: 'orders'
	},
	{
		name: 'orders.quotations.export',
		description: 'Download the quotations you can view as a file',
		group: 'orders'
	},
	{ name: 'orders.orders.read', description: 'View orders', group: 'orders' },
	{
		name: 'orders.orders.read_team',
		description: 'View orders on your own leads and those of everyone under you',
		group: 'orders'
	},
	{
		name: 'orders.orders.read_all',
		description: 'View every order in the company',
		group: 'orders'
	},
	{
		name: 'orders.orders.manage',
		description: 'Confirm, pack, invoice, cancel and complete orders',
		group: 'orders'
	},
	{
		name: 'orders.orders.export',
		description: 'Download the orders you can view as a file',
		group: 'orders'
	},
	{
		name: 'orders.schemes.manage',
		description: 'Create and change free quantity schemes',
		group: 'orders'
	},
	{ name: 'orders.price_lists.read', description: 'View price lists', group: 'orders' },
	{
		name: 'orders.price_lists.write',
		description: 'Create and change price lists',
		group: 'orders'
	},
	{ name: 'orders.payments.read', description: 'View payments', group: 'orders' },
	{ name: 'orders.payments.record', description: 'Record a payment receipt', group: 'orders' },
	{ name: 'orders.payments.export', description: 'Download payments as a file', group: 'orders' },
	{ name: 'orders.invoices.read', description: 'View invoices and credit notes', group: 'orders' },
	{
		name: 'orders.invoices.export',
		description: 'Download invoices and credit notes as a file',
		group: 'orders'
	},
	{
		name: 'orders.targets.manage',
		description: 'Set the monthly sales targets of the members in your team',
		group: 'orders'
	},
	{
		name: 'orders.discounts.approve',
		description: 'Approve a quotation discount above the requester’s limit',
		group: 'orders'
	},
	{ name: 'orders.write_offs.manage', description: 'Write off an unpaid balance', group: 'orders' },
	{
		name: 'orders.write_offs.approve',
		description:
			'Approve a write-off above the requester’s limit, and record returns against opening bills',
		group: 'orders'
	},
	{
		name: 'orders.quotations.override_rate',
		description: 'Type a quotation line’s rate instead of a discount, where the company allows it',
		group: 'orders'
	},
	{
		name: 'orders.credit.manage',
		description: "Move an invoice's due date and set a customer's credit terms",
		group: 'orders'
	},
	{
		name: 'orders.credit.override',
		description: "Confirm an order past a customer's credit hold",
		group: 'orders'
	},
	{
		name: 'orders.cheques.reconcile',
		description: 'Deposit, clear and bounce cheques',
		group: 'orders'
	},
	{
		name: 'orders.customers.import',
		description: 'Import customer accounts and opening bills from a workbook',
		group: 'orders'
	},

	// --- Reports ---
	{
		name: 'reports.performance.view',
		description: 'View their own activity and activity targets',
		group: 'reports'
	},
	{
		name: 'reports.performance.view_team',
		description: 'View the activity and activity targets of everyone under them',
		group: 'reports'
	},
	{
		name: 'reports.performance.export',
		description: 'Download the activity reports as a file',
		group: 'reports'
	},
	{
		name: 'reports.leaderboard.view',
		description: 'See the leaderboard with names',
		group: 'reports'
	},
	{
		name: 'reports.growth.view',
		description: 'Read the growth dashboard',
		group: 'reports'
	},
	{
		name: 'reports.marketplace.view',
		description: 'Read what bought leads returned',
		group: 'reports'
	},
	{
		name: 'reports.marketplace.export',
		description: 'Download the lead return report as a file',
		group: 'reports'
	},
	{
		name: 'analytics.activity_targets.manage',
		description: 'Set the monthly activity targets of the members in your team',
		group: 'analytics'
	},
	{ name: 'reports.sales.view', description: 'Read the sales reports', group: 'reports' },
	{
		name: 'reports.sales.export',
		description: 'Download the sales reports as a file',
		group: 'reports'
	},
	{ name: 'reports.gst.view', description: 'Read the GST reports', group: 'reports' },
	{
		name: 'reports.gst.export',
		description: 'Download the GST reports as a file',
		group: 'reports'
	},
	{ name: 'reports.purchase.view', description: 'Read the purchase reports', group: 'reports' },
	{
		name: 'reports.purchase.export',
		description: 'Download the purchase reports as a file',
		group: 'reports'
	},
	{ name: 'reports.stock.view', description: 'Read the stock reports', group: 'reports' },
	{
		name: 'reports.stock.export',
		description: 'Download the stock reports as a file',
		group: 'reports'
	},
	{ name: 'reports.dispatch.view', description: 'Read the dispatch reports', group: 'reports' },
	{
		name: 'reports.dispatch.export',
		description: 'Download the dispatch reports as a file',
		group: 'reports'
	},
	{ name: 'reports.crm.view', description: 'Read the lead and call reports', group: 'reports' },
	{
		name: 'reports.crm.export',
		description: 'Download the lead and call reports as a file',
		group: 'reports'
	},

	// --- Company settings (ADR 0070: the company commerce policy) ---
	{
		name: 'company_settings.read',
		description: 'View the commerce policy, its history and the GST rate list',
		group: 'company settings'
	},
	{
		name: 'company_settings.manage',
		description: 'Change the commerce settings that are not tax',
		group: 'company settings'
	},
	{
		name: 'company_settings.tax.manage',
		description: 'Change the tax, document and compliance settings and the GST rate list',
		group: 'company settings'
	},

	// --- Notifications ---
	{
		name: 'notifications.inbox.read',
		description: 'Read own notifications',
		group: 'notifications'
	},
	{
		name: 'notifications.inbox.manage',
		description: 'Mark own notifications read or dismissed',
		group: 'notifications'
	},

	// --- Home ---
	{
		name: 'home.data_completeness.view',
		description: 'See what the company data is missing and what that blocks',
		group: 'home'
	},

	{ name: 'people.attendance.record', description: 'Start and end their own day', group: 'people' },
	{
		name: 'people.attendance.read_team',
		description: 'See their team’s attendance',
		group: 'people'
	},
	{ name: 'people.attendance.read_all', description: 'See everyone’s attendance', group: 'people' },
	{
		name: 'people.attendance.manage',
		description: 'Approve attendance corrections of their team',
		group: 'people'
	},
	{
		name: 'people.attendance.manage_all',
		description: 'Correct anyone’s attendance',
		group: 'people'
	},
	{ name: 'people.attendance.export', description: 'Export attendance', group: 'people' },
	{ name: 'people.leave.apply', description: 'Apply for leave', group: 'people' },
	{ name: 'people.leave.read_team', description: 'See their team’s leave', group: 'people' },
	{ name: 'people.leave.read_all', description: 'See everyone’s leave', group: 'people' },
	{ name: 'people.leave.approve', description: 'Approve their team’s leave', group: 'people' },
	{
		name: 'people.leave.approve_all',
		description: 'Approve anyone’s leave and give grants',
		group: 'people'
	},
	{ name: 'people.leave.export', description: 'Export leave', group: 'people' },
	{ name: 'people.reports.submit', description: 'Submit a daily report', group: 'people' },
	{
		name: 'people.reports.read_team',
		description: 'Read their team’s daily reports',
		group: 'people'
	},
	{
		name: 'people.reports.read_all',
		description: 'Read everyone’s daily reports',
		group: 'people'
	},
	{ name: 'people.reports.review', description: 'Review daily reports', group: 'people' },
	{ name: 'people.reports.export', description: 'Export daily reports', group: 'people' },
	{
		name: 'people.reviews.read_team',
		description: 'See their team’s monthly reviews',
		group: 'people'
	},
	{ name: 'people.reviews.read_all', description: 'See all monthly reviews', group: 'people' },
	{ name: 'people.reviews.write', description: 'Write monthly reviews', group: 'people' },
	{
		name: 'people.configure',
		description: 'Set holidays, work days and leave types',
		group: 'people'
	}
];

/**
 * Go's `platformReserved` (internal/common/permission/implication.go): names `tenant.admin` never implies.
 * Nobody but a super user may put one on a role or grant one (`authority.mayChangePermissions`:
 * "platform-reserved"), and none can be asked for in a permission request (`permission.IsRequestable`).
 * `tenant.admin` is in the list: only an owner confers it. Held against Go's `role-catalog.json` in
 * `tests/unit/features/auth/permissions.test.ts`.
 */
export const PLATFORM_RESERVED: ReadonlySet<string> = new Set([
	'tenant.admin',
	'platform.tenants.view',
	'platform.tenants.create',
	'platform.tenants.manage',
	'platform.users.view',
	'platform.users.create',
	'platform.users.manage',
	'platform.roles.view',
	'platform.roles.manage',
	'platform.impersonation.manage',
	'platform.tenants.ownership',
	'platform.unverified_contacts.manage',
	'platform.lead_entitlements.manage',
	'platform.marketplace_catalogue.manage',
	'platform.audit.view',
	'identity.tenants.suspend',
	'identity.tenants.activate'
]);

/**
 * Go's `authority.AdminTierOnlyPermissions` (admin_tier.go): held and conferred only at the Administrator tier or
 * above, so a role below it is not offered them. `identity.users.create` and `identity.users.import` (both add
 * members) plus the two company-settings writes (`company_settings.read` is not in the set). Held against Go's `role-catalog.json` in
 * `permissions.test.ts`.
 */
export const ADMIN_TIER_ONLY: ReadonlySet<string> = new Set([
	'identity.users.create',
	'identity.users.import',
	'company_settings.manage',
	'company_settings.tax.manage',
	// the workbook importer (ADR 0081): an import moves a company's whole records in
	'purchase.suppliers.import',
	'inventory.catalog.import',
	'crm.customers.import',
	'orders.customers.import',
	'crm.leads.import'
]);

/**
 * Go's `permission.IsPlatformManagedRole` (implication.go): `identity.roles.create`, `update` and `manage` are LeadKart
 * platform authority (owner ruling 2026-11-25, ADR 0073 addendum). A company never holds, is granted or requests them:
 * Go answers 422 `permission_not_requestable` to a request and 403 `grant_exceeds_authority` to an override, a role
 * grant, an assign or an approval; only a platform operator (and an impersonation session) holds them. Held against
 * Go in `tests/unit/features/auth/permissions.test.ts`.
 */
export const PLATFORM_MANAGED_ROLE: ReadonlySet<string> = new Set([
	'identity.roles.create',
	'identity.roles.update',
	'identity.roles.manage'
]);

/**
 * Go's `authority.mayConferManaged`: the three platform-managed names may be CONFERRED (on a role, or on a member's
 * override grants or revocations) only when `mayManageRoles && !impersonation && (platformOperator || superUser) &&
 * sameTenant(target, own)`. Mirrored from the capabilities: `is_platform` is "(operator or super user) and not an
 * impersonation session" (slug-anchored at issuance); `mayManageRoles` is "satisfies one of the three names in its own
 * tenant", i.e. a super user of the platform tenant, or one of the three names, or the `platform.roles.manage`
 * equivalent in `effective_permissions`; `inCompanyScope` stands for "the target is not the
 * caller's own tenant" (an operator scoped into a company; scoped into LeadKart's own tenant it is false, as Go's
 * `sameTenant` holds there). Everywhere else (a company's own admin, an operator in a company's scope, an
 * impersonation session, LeadKart staff without role-management authority) Go answers 403 `grant_exceeds_authority`.
 * Taking one away is never refused. The one rule behind the role permission tree and the overrides panel.
 */
export function mayConferPlatformManaged(
	caps:
		| {
				is_platform: boolean;
				is_super_user?: boolean;
				impersonation?: unknown;
				effective_permissions?: readonly string[];
		  }
		| null
		| undefined,
	inCompanyScope: boolean
): boolean {
	if (caps == null || !caps.is_platform || caps.impersonation || inCompanyScope) return false;
	if (caps.is_super_user) return true;
	const held = caps.effective_permissions ?? [];
	return held.some((n) => PLATFORM_MANAGED_ROLE.has(n) || n === 'platform.roles.manage');
}

/**
 * Go's `permission.IsRequestable`: exactly what `tenant.admin` implies (every catalogue name that is not
 * platform-reserved) minus the platform-managed role names. The one list behind every picker of names a company may
 * ask for or be given; the Go comparison in `permissions.test.ts` holds it to Go's own rule.
 */
export const isRequestable = (name: string): boolean =>
	PERMISSION_CATALOGUE.some((entry) => entry.name === name) &&
	!PLATFORM_RESERVED.has(name) &&
	!PLATFORM_MANAGED_ROLE.has(name);

const DESCRIPTION: ReadonlyMap<string, string> = new Map(
	PERMISSION_CATALOGUE.map((entry) => [entry.name, entry.description])
);

/** A permission as people read it: what it allows (its catalogue line), or its name when the catalogue has none. */
export const permissionDescription = (name: string): string => DESCRIPTION.get(name) ?? name;

/** The names a member may ask for in a permission request (Go's `IsRequestable`). */
export const requestablePermissions = (): PermissionCatalogueEntry[] =>
	PERMISSION_CATALOGUE.filter((entry) => isRequestable(entry.name));

/**
 * The names of a role's permission tree the caller may not change, by name -> why. Go decides per CHANGED name
 * (`authority.mayChangePermissions`): a platform-reserved one is refused to everyone but a super user, and any other
 * must be held by the caller; one refused name fails the whole save without saying which. `holds` is the session's own
 * rule (`session.can`), which already holds everything for a super user, so a name it holds is never refused here.
 * The platform-managed role names are refused whatever the caller holds unless `mayConfer` says it may confer them
 * (`mayConferPlatformManaged`); the tree keeps the state such a name already has.
 */
export function unchangeablePermissions(
	holds: (name: string) => boolean,
	reasons: { reserved: string; notHeld: string; platformManaged?: string },
	mayConfer = true
): Record<string, string> {
	const refused: Record<string, string> = {};
	for (const { name } of PERMISSION_CATALOGUE) {
		if (!mayConfer && PLATFORM_MANAGED_ROLE.has(name)) {
			refused[name] = reasons.platformManaged ?? reasons.notHeld;
			continue;
		}
		if (holds(name)) continue;
		refused[name] = PLATFORM_RESERVED.has(name) ? reasons.reserved : reasons.notHeld;
	}
	return refused;
}

/**
 * Group catalogue entries by their top-level `group` field for tree rendering.
 */
export function groupedCatalogue(): Map<string, PermissionCatalogueEntry[]> {
	const groups = new Map<string, PermissionCatalogueEntry[]>();
	for (const entry of PERMISSION_CATALOGUE) {
		const bucket = groups.get(entry.group) ?? [];
		bucket.push(entry);
		groups.set(entry.group, bucket);
	}
	return groups;
}
