/**
 * THE route / permission config. The dock and the tab bar, the page titles, the command
 * palette's "Pages" group, the operator scope tabs and
 * the server route guards all read this table; there is no second list of
 * routes or of who may see them.
 *
 * Pure module: no icons, no `.svelte` (icons live in `nav-icons.ts`, client only),
 * so server code can import it.
 *
 * Visibility is a permission check and nothing else (see
 * `features/auth/capabilities.ts`): never tier, rank, `is_super_user` or
 * `is_platform`. Two things shape an entry besides its permissions:
 *
 *   context  where it exists. 'own' = the caller's own tenant, 'scope' = while an
 *            operator acts inside another tenant (the BFF sends X-Tenant-Id),
 *            'both' = either. Entries that Go refuses in tenant context
 *            (permission requests) are 'own'; the operator scope tree is 'scope'.
 *   access   any-of permissions (or just "signed in").
 */
import type { ResolvedPathname } from '$app/types';
import { offers, type Operation } from '#lib/api/impersonation-offered-actions.ts';
import { can, canAny, type Capabilities } from '#lib/features/auth/capabilities.ts';
import { ACTION, P } from '#lib/features/auth/permissions.ts';

export type Caps = Capabilities | null | undefined;

/** The apps of the dock: each has an identity colour (`--app-<key>`, scope class `.app-<key>`). */
export type AppKey =
	| 'home'
	| 'leads'
	| 'orders'
	| 'stock'
	| 'tasks'
	| 'dispatch'
	| 'purchase'
	| 'payments'
	| 'marketplace'
	| 'supply'
	| 'supplyUpload'
	| 'supplyPilots'
	| 'reports'
	| 'team'
	| 'teamHolidays'
	| 'teamSettings'
	| 'teamAttendance'
	| 'teamRegister'
	| 'teamCorrections'
	| 'teamSignIns'
	| 'teamLeave'
	| 'teamLeaveBalances'
	| 'teamToday'
	| 'teamReports'
	| 'teamReviews'
	| 'settings'
	| 'companies'
	| 'people';

type NavContext = 'own' | 'scope' | 'both';
type NavSectionId = 'main' | 'operator' | 'tenantContext' | 'administration' | 'crm' | 'account';
export type AccessRule =
	| { readonly kind: 'authenticated' }
	| { readonly kind: 'any'; readonly permissions: readonly string[] }
	| { readonly kind: 'all'; readonly permissions: readonly string[] };

export interface NavRoute {
	readonly href: ResolvedPathname;
	readonly label: string;
	readonly section: NavSectionId;
	readonly context: NavContext;
	readonly access: AccessRule;
	/** A second rule that opens the entry too. */
	readonly orAccess?: AccessRule;
	/** Guards a sub-tree but is not rendered in navigation. */
	readonly hidden?: true;
}

const AUTHENTICATED: AccessRule = { kind: 'authenticated' };
const allOf = (...permissions: string[]): AccessRule => ({ kind: 'all', permissions });
const anyOf = (...permissions: string[]): AccessRule => ({ kind: 'any', permissions });

/** Each list export's permission (W1 exports), as Go gates its route. */
export const EXPORT_ACCESS = {
	leads: anyOf(P.crmLeadsExport),
	orders: anyOf(P.ordersOrdersExport),
	quotations: anyOf(P.ordersQuotationsExport),
	payments: anyOf(P.ordersPaymentsExport),
	dailyReports: anyOf(P.peopleReportsExport),
	invoices: anyOf(P.ordersInvoicesExport),
	catalog: anyOf(P.inventoryCatalogExport),
	stock: anyOf(P.inventoryStockExport),
	suppliers: anyOf(P.purchaseSuppliersExport),
	purchaseOrders: anyOf(P.purchaseOrdersExport),
	bills: anyOf(P.purchaseBillsExport),
	purchasePayments: anyOf(P.purchasePaymentsExport),
	materials: anyOf(P.purchaseMaterialsExport),
	jobwork: anyOf(P.purchaseJobworkExport),
	salesReports: anyOf(P.reportsSalesExport),
	gstReports: anyOf(P.reportsGstExport),
	purchaseReports: anyOf(P.reportsPurchaseExport),
	stockReports: anyOf(P.reportsStockExport),
	dispatchReports: anyOf(P.reportsDispatchExport),
	crmReports: anyOf(P.reportsCrmExport)
} as const;

/** Each app's import permission, as Go gates its bulk endpoints: its import pages' guard, and any of them the workbook's. */
const IMPORT = {
	purchase: P.purchaseSuppliersImport,
	inventory: P.inventoryCatalogImport,
	payments: P.ordersCustomersImport,
	/** The customers kind is Customers' (crm), its accounts Payments' (orders): a customers sheet lands as both. */
	customers: P.crmCustomersImport,
	/** The leads and their follow-ups (Go: POST /crm/leads/bulk and /crm/follow-ups/bulk). */
	leads: P.crmLeadsImport
} as const;

export const NAV_ROUTES = {
	home: {
		href: '/home',
		label: 'Home',
		section: 'main',
		context: 'both',
		access: AUTHENTICATED
	},
	// "Complete your data", the owner Home card's page. Go: GET /data-completeness needs home.data_completeness.view
	// (tenant.admin implies it: the counts are company-wide, so only full-scope roles hold it). Own company only: an
	// operator's Home is the staff Home.
	homeCompleteness: {
		href: '/home/complete-your-data',
		label: 'Complete your data',
		section: 'main',
		context: 'own',
		access: anyOf(P.homeDataCompletenessView),
		hidden: true
	},

	// Operator — Go: GET /platform/tenants + /platform/stats need platform.tenants.view,
	// GET /platform/persons* needs platform.users.view.
	tenants: {
		href: '/operator/tenants',
		label: 'Tenants',
		section: 'operator',
		context: 'both',
		access: anyOf(P.platformTenantsView)
	},
	persons: {
		href: '/operator/persons',
		label: 'People',
		section: 'operator',
		context: 'both',
		access: anyOf(P.platformUsersView)
	},
	// LeadKart staff's queue of email-change requests (ADR 0078), the People app's other view; Go's notification link
	// is /operator/email-change-requests/{id}. Go: GET and the decisions need platform.users.manage.
	staffEmailChanges: {
		href: '/operator/email-change-requests',
		label: 'Email changes',
		section: 'operator',
		context: 'own',
		access: anyOf(P.platformUsersManage)
	},
	// Go: GET /platform/audit/access needs platform.audit.view (platform-reserved: tenant.admin never implies it).
	// Platform-wide, so it exists in LeadKart's own context, not inside a company.
	platformAudit: {
		href: '/operator/audit',
		label: 'Platform access',
		section: 'operator',
		context: 'own',
		access: anyOf(P.platformAuditView)
	},

	// The operator scope tree (an operator acting inside a tenant). Go, scoped calls:
	// tenant read + audit = platform.tenants.view|manage; users read = platform.users.view|manage;
	// roles read = platform.roles.view|manage.
	// The tree's own root (a redirect to Profile): guard-only, so every page under /operator/scope resolves.
	scope: {
		href: '/operator/scope',
		label: 'Tenant context',
		section: 'tenantContext',
		context: 'scope',
		access: anyOf(P.platformTenantsView),
		hidden: true
	},
	scopeProfile: {
		href: '/operator/scope/profile',
		label: 'Profile',
		section: 'tenantContext',
		context: 'scope',
		access: anyOf(P.platformTenantsView, P.platformTenantsManage)
	},
	scopeMembers: {
		href: '/operator/scope/members',
		label: 'Members',
		section: 'tenantContext',
		context: 'scope',
		access: anyOf(P.platformUsersView, P.platformUsersManage)
	},
	// Go: POST /users/bulk inside the scope needs platform.users.create or manage (the import's platform equivalents).
	scopeMembersImport: {
		href: '/operator/scope/members/import',
		label: 'Import team',
		section: 'tenantContext',
		context: 'scope',
		access: anyOf(P.platformUsersCreate, P.platformUsersManage),
		hidden: true
	},
	scopeRoles: {
		href: '/operator/scope/roles',
		label: 'Roles',
		section: 'tenantContext',
		context: 'scope',
		access: anyOf(P.platformRolesView, P.platformRolesManage)
	},
	scopeActivity: {
		href: '/operator/scope/activity',
		label: 'Activity',
		section: 'tenantContext',
		context: 'scope',
		access: anyOf(P.platformTenantsView, P.platformTenantsManage)
	},
	scopeSettings: {
		href: '/operator/scope/settings',
		label: 'Settings',
		section: 'tenantContext',
		context: 'scope',
		access: anyOf(P.platformTenantsView, P.platformTenantsManage)
	},

	scopeMarketplace: {
		href: '/operator/scope/marketplace',
		label: 'Marketplace',
		section: 'tenantContext',
		context: 'scope',
		access: allOf(P.platformLeadEntitlementsManage, P.platformTenantsView)
	},

	// Administration of the caller's own tenant.
	tenantSettings: {
		href: '/settings/tenant',
		label: 'Tenant Settings',
		section: 'administration',
		context: 'own',
		access: anyOf(P.identityTenantsView)
	},
	// The one company section that reads its own Go resource (GET /company/commerce-settings needs
	// company_settings.read): its tab shows only with it, and a direct URL without it is refused here.
	// Go: GET /company/document-settings needs company_settings.read.
	tenantDocuments: {
		href: '/settings/tenant/documents',
		label: 'Documents',
		section: 'administration',
		context: 'own',
		access: anyOf(P.companySettingsRead),
		hidden: true
	},
	tenantRules: {
		href: '/settings/tenant/rules',
		label: 'Business rules',
		section: 'administration',
		context: 'own',
		access: anyOf(P.companySettingsRead),
		hidden: true
	},
	// Go: GET /tenants/{tenantId}/drug-licences needs identity.tenants.view.
	tenantLicences: {
		href: '/settings/tenant/licences',
		label: 'Drug licences',
		section: 'administration',
		context: 'own',
		access: anyOf(P.identityTenantsView),
		hidden: true
	},
	// Go: GET /tenants/{tenantId}/audit/events needs identity.tenants.view_audit; viewing the company is not enough.
	tenantActivity: {
		href: '/settings/tenant/activity',
		label: 'Activity',
		section: 'administration',
		context: 'own',
		access: anyOf(P.identityTenantsViewAudit),
		hidden: true
	},
	// Go: GET /company/bank-accounts needs company_settings.read (or orders.cheques.reconcile, for the deposit slip picker).
	tenantBankAccounts: {
		href: '/settings/tenant/bank-accounts',
		label: 'Bank accounts',
		section: 'administration',
		context: 'own',
		access: anyOf(P.companySettingsRead),
		hidden: true
	},
	// Go: GET /company/gst-rates needs company_settings.read (or a catalogue permission, for the product form's picker,
	// which reads it there): the section sits in Company settings, so it opens with the other company sections' read.
	// Adding and switching a rate need company_settings.tax.manage, checked on the section's actions.
	tenantGstRates: {
		href: '/settings/tenant/gst-rates',
		label: 'GST rates',
		section: 'administration',
		context: 'own',
		access: anyOf(P.companySettingsRead),
		hidden: true
	},
	// Go: GET /company/drug-schedule-classes reads like the GST rates; writes need company_settings.tax.manage,
	// checked on the section's actions.
	tenantDrugSchedules: {
		href: '/settings/tenant/drug-schedules',
		label: 'Drug schedules',
		section: 'administration',
		context: 'own',
		access: anyOf(P.companySettingsRead),
		hidden: true
	},
	// The company workbook import (onboarding): one v1 workbook, every sheet through its kind's bulk endpoint, each needing
	// its kind's import permission (IMPORT). Any one opens the page; a sheet of a kind the caller may not import is read
	// and not imported. An operator imports while impersonating the company's admin: Go refuses every write but the
	// identity routes' under X-Tenant-Id, so there is no scope page.
	companyImport: {
		href: '/settings/import',
		label: 'Import a workbook',
		section: 'administration',
		context: 'own',
		access: anyOf(IMPORT.purchase, IMPORT.inventory, IMPORT.payments),
		hidden: true
	},
	// Go: POST /roles needs identity.roles.create, which no company member holds (LeadKart platform
	// authority, ADR 0073 addendum), so only an operator with platform.roles.manage under X-Tenant-Id
	// reaches it: the one list is ACTION.roleCreate. The create form posts through the scope header.
	roleNew: {
		href: '/settings/roles/new',
		label: 'New role',
		section: 'administration',
		context: 'both',
		access: anyOf(...ACTION.roleCreate),
		hidden: true
	},
	team: {
		href: '/settings/users',
		label: 'Team',
		section: 'administration',
		context: 'own',
		access: anyOf(P.identityUsersView)
	},
	// Go: POST /users/bulk and GET /imports?kind=users need identity.users.import (Administrator tier).
	teamImport: {
		href: '/settings/users/import',
		label: 'Import team',
		section: 'administration',
		context: 'own',
		access: anyOf(P.identityUsersImport),
		hidden: true
	},
	// Go: any attendance permission or people.configure reads the calendar and the rules
	teamHolidays: {
		href: '/team/holidays',
		label: 'Holidays',
		section: 'administration',
		context: 'own',
		access: anyOf(
			P.peopleAttendanceRecord,
			P.peopleAttendanceReadTeam,
			P.peopleAttendanceReadAll,
			P.peopleAttendanceManage,
			P.peopleConfigure
		)
	},
	// Own records are never behind a permission; these screens widen by permission.
	teamAttendance: {
		href: '/team/attendance/month',
		label: 'Attendance',
		section: 'administration',
		context: 'own',
		access: AUTHENTICATED
	},
	teamRegister: {
		href: '/team/attendance/register',
		label: 'Day register',
		section: 'administration',
		context: 'own',
		access: anyOf(P.peopleAttendanceReadTeam, P.peopleAttendanceReadAll)
	},
	teamCorrections: {
		href: '/team/attendance/corrections',
		label: 'Corrections',
		section: 'administration',
		context: 'own',
		access: AUTHENTICATED
	},
	teamSignIns: {
		href: '/team/attendance/sign-ins',
		label: 'Sign-ins',
		section: 'administration',
		context: 'own',
		access: AUTHENTICATED
	},
	teamLeave: {
		href: '/team/leave',
		label: 'Leave',
		section: 'administration',
		context: 'own',
		access: AUTHENTICATED
	},
	teamLeaveBalances: {
		href: '/team/leave/balances',
		label: 'Leave balances',
		section: 'administration',
		context: 'own',
		access: AUTHENTICATED
	},
	teamToday: {
		href: '/team/today',
		label: 'Today',
		section: 'administration',
		context: 'own',
		access: anyOf(P.peopleAttendanceReadTeam, P.peopleAttendanceReadAll)
	},
	teamReports: {
		href: '/team/daily-reports',
		label: 'Daily reports',
		section: 'administration',
		context: 'own',
		// Own records are never behind a permission; the screens widen by permission.
		access: AUTHENTICATED
	},
	teamReviews: {
		href: '/team/reviews',
		label: 'Reviews',
		section: 'administration',
		context: 'own',
		// Own records are never behind a permission; the screens widen by permission.
		access: AUTHENTICATED
	},
	teamSettings: {
		href: '/team/settings',
		label: 'Workday rules',
		section: 'administration',
		context: 'own',
		access: anyOf(P.peopleConfigure)
	},
	roles: {
		href: '/settings/roles',
		label: 'Roles',
		section: 'administration',
		context: 'own',
		access: anyOf(P.identityRolesView)
	},

	// CRM. Reads work in tenant context; writes are blocked there (capabilities.ts).
	leads: {
		href: '/leads',
		label: 'Leads',
		section: 'crm',
		context: 'both',
		access: anyOf(P.crmLeadsRead)
	},
	// Go: GET /crm/calls, the calls of members in the caller's lead scope.
	leadsCalls: {
		href: '/leads/calls',
		label: 'Calls',
		section: 'crm',
		context: 'own',
		access: anyOf(P.crmLeadsRead)
	},
	// Leads' Import inbox: the leads and follow-ups a workbook import held to fix (Go: GET /imports/inbox?kind=, retry and
	// dismiss need crm.leads.import, Administrator tier). Own company only, as Payments' inbox.
	leadsImportInbox: {
		href: '/leads/import-inbox',
		label: 'Import inbox',
		section: 'crm',
		context: 'own',
		access: anyOf(IMPORT.leads)
	},
	// Go: GET /crm/distribution-rules takes either permission; only the manage one may PUT (the page reads for the other).
	leadsRules: {
		href: '/leads/rules',
		label: 'Rules',
		section: 'crm',
		context: 'own',
		access: anyOf(P.crmDistributionRulesManage, P.crmLeadsAssign)
	},
	// Go: PUT /crm/lead-settings needs crm.lead_settings.manage (every lead reader may GET it, for the lead form).
	leadsSettings: {
		href: '/leads/settings',
		label: 'Lead settings',
		section: 'crm',
		context: 'own',
		access: anyOf(P.crmLeadSettingsManage)
	},
	// Go: POST /crm/leads/bulk and /crm/follow-ups/bulk need crm.leads.import: the leads workbook import page.
	leadsImport: {
		href: '/leads/import',
		label: 'Import leads',
		section: 'crm',
		context: 'own',
		access: anyOf(IMPORT.leads),
		hidden: true
	},
	orders: {
		href: '/orders',
		label: 'Orders',
		section: 'crm',
		context: 'both',
		// The page is the orders list (`GET /orders/orders` needs orders.orders.read): quotations alone open nothing.
		// The scope tiers (read_team / read_all) narrow WHICH orders Go lists; they never open the list.
		access: anyOf(P.ordersOrdersRead)
	},
	quotations: {
		href: '/orders/quotations',
		label: 'Quotations',
		section: 'crm',
		context: 'both',
		access: anyOf(P.ordersQuotationsRead),
		hidden: true
	},
	schemes: {
		href: '/orders/schemes',
		label: 'Schemes',
		section: 'crm',
		context: 'both',
		access: anyOf(P.ordersQuotationsRead),
		hidden: true
	},
	// Go: GET /orders/invoices and GET /orders/invoices/{id} need orders.invoices.read.
	invoices: {
		href: '/invoices',
		label: 'Invoices',
		section: 'crm',
		context: 'both',
		access: anyOf(P.ordersInvoicesRead)
	},
	// Go: GET /orders/receivables and GET /orders/cheques need orders.payments.read; the orders scope tiers narrow
	// WHICH rows (ADR 0075). The page is the Due list: cheques are another section of the same app.
	payments: {
		href: '/payments',
		label: 'Payments',
		section: 'crm',
		context: 'both',
		access: anyOf(P.ordersPaymentsRead)
	},
	// Payments' Import inbox: the customer accounts and opening bills a workbook import held to fix (Go: GET
	// /imports/inbox?kind=, retry and dismiss need orders.customers.import, Administrator tier). Own company only:
	// LeadKart staff work an inbox inside an impersonation session; under X-Tenant-Id Go refuses the writes.
	paymentsImportInbox: {
		href: '/payments/import-inbox',
		label: 'Import inbox',
		section: 'crm',
		context: 'own',
		access: anyOf(IMPORT.payments, IMPORT.customers)
	},
	// Go: POST /orders/customer-accounts/bulk, /orders/opening-bills/bulk and GET /imports?kind= need
	// orders.customers.import (Administrator tier): the customers and open bills import pages.
	paymentsImport: {
		href: '/payments/import',
		label: 'Import',
		section: 'crm',
		context: 'own',
		access: anyOf(IMPORT.payments),
		hidden: true
	},
	// Customers sheet: lands as customers (POST /crm/customers/bulk, crm.customers.import) then their accounts (POST
	// /orders/customer-accounts/bulk, orders.customers.import), so it needs both. Longer than /payments/import, so it wins.
	paymentsImportCustomers: {
		href: '/payments/import/customers',
		label: 'Import customers',
		section: 'crm',
		context: 'own',
		access: allOf(IMPORT.customers, IMPORT.payments),
		hidden: true
	},
	// Open bills sheet: bills owed by customers land through orders (orders.customers.import), bills owed to suppliers
	// through purchase (purchase.suppliers.import); either opens the page, and the kind the person may not import is to fix
	// here, never sent (`importableKinds`).
	paymentsImportOpenBills: {
		href: '/payments/import/open-bills',
		label: 'Import open bills',
		section: 'crm',
		context: 'own',
		access: anyOf(IMPORT.payments, IMPORT.purchase),
		hidden: true
	},
	// Go: the landing is the product list (catalogRead = catalog.read|manage). Stock
	// permissions alone reach nothing — batches live under a product.
	inventory: {
		href: '/inventory',
		label: 'Inventory',
		section: 'crm',
		context: 'both',
		access: anyOf(P.inventoryCatalogRead, P.inventoryCatalogManage)
	},
	// Go: GET /inventory/stock-counts needs inventory.stock.read|manage|approve (never inside a company's scope).
	stockCounts: {
		href: '/inventory/counts',
		label: 'Stock counts',
		section: 'crm',
		context: 'own',
		access: anyOf(P.inventoryStockRead, P.inventoryStockManage, P.inventoryStockApprove)
	},
	// Stock's Import inbox: the products and batches a workbook import held to fix (inventory.catalog.import; see
	// Payments').
	stockImportInbox: {
		href: '/inventory/import-inbox',
		label: 'Import inbox',
		section: 'crm',
		context: 'own',
		access: anyOf(IMPORT.inventory)
	},
	// Go: POST /inventory/products/bulk, /inventory/batches/bulk and GET /imports?kind= need inventory.catalog.import
	// (Administrator tier): the medicines and batches import pages.
	inventoryImport: {
		href: '/inventory/import',
		label: 'Import',
		section: 'crm',
		context: 'own',
		access: anyOf(IMPORT.inventory),
		hidden: true
	},
	// Reports. Go: each report's GET under /orders/reports and /purchase/reports needs its own reports.*.view; the
	// catalogue opens to any of them, and to a rep's Targets.
	reportsCatalogue: {
		href: '/reports',
		label: 'Reports',
		section: 'crm',
		context: 'own',
		access: anyOf(
			P.reportsSalesView,
			P.reportsGstView,
			P.reportsPurchaseView,
			P.reportsStockView,
			P.reportsDispatchView,
			P.reportsCrmView,
			P.ordersOrdersRead
		)
	},
	reportsSalesRegister: {
		href: '/reports/sales-register',
		label: 'Sales register',
		section: 'crm',
		context: 'own',
		access: anyOf(P.reportsSalesView),
		hidden: true
	},
	reportsDayBook: {
		href: '/reports/day-book',
		label: 'Day book',
		section: 'crm',
		context: 'own',
		access: anyOf(P.reportsSalesView),
		hidden: true
	},
	reportsGstr1: {
		href: '/reports/gstr-1',
		label: 'GSTR-1',
		section: 'crm',
		context: 'own',
		access: anyOf(P.reportsGstView),
		hidden: true
	},
	reportsGstr3b: {
		href: '/reports/gstr-3b',
		label: 'GSTR-3B',
		section: 'crm',
		context: 'own',
		access: anyOf(P.reportsGstView),
		hidden: true
	},
	reportsItcSummary: {
		href: '/reports/itc-summary',
		label: 'ITC summary',
		section: 'crm',
		context: 'own',
		access: anyOf(P.reportsGstView),
		hidden: true
	},
	reportsPurchaseRegister: {
		href: '/reports/purchase-register',
		label: 'Purchase register',
		section: 'crm',
		context: 'own',
		access: anyOf(P.reportsPurchaseView),
		hidden: true
	},
	reportsPurchaseLines: {
		href: '/reports/purchase-lines',
		label: 'Purchase lines',
		section: 'crm',
		context: 'own',
		access: anyOf(P.reportsPurchaseView),
		hidden: true
	},
	reportsSalesLines: {
		href: '/reports/sales-lines',
		label: 'Sales lines',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsSalesView, P.ordersInvoicesRead),
		hidden: true
	},
	reportsSalesBatches: {
		href: '/reports/sales-batches',
		label: 'Sales by batch',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsSalesView, P.ordersInvoicesRead),
		hidden: true
	},
	reportsScheduledDrugSales: {
		href: '/reports/scheduled-drug-sales',
		label: 'Scheduled drug sales',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsSalesView, P.ordersInvoicesRead),
		hidden: true
	},
	reportsCollections: {
		href: '/reports/collections',
		label: 'Collections',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsSalesView, P.ordersPaymentsRead),
		hidden: true
	},
	reportsReceivableAgeings: {
		href: '/reports/receivable-ageings',
		label: 'Receivable ageing',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsSalesView, P.ordersPaymentsRead),
		hidden: true
	},
	reportsDiscountsWriteOffs: {
		href: '/reports/discounts-write-offs',
		label: 'Discounts and write-offs',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsSalesView, P.ordersPaymentsRead),
		hidden: true
	},
	reportsChequeBounces: {
		href: '/reports/cheque-bounces',
		label: 'Cheque bounces',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsSalesView, P.ordersPaymentsRead),
		hidden: true
	},
	reportsMsmeOutstandings: {
		href: '/reports/msme-outstandings',
		label: 'MSME outstanding',
		section: 'crm',
		context: 'own',
		access: anyOf(P.reportsPurchaseView),
		hidden: true
	},
	reportsStockSummaries: {
		href: '/reports/stock-summaries',
		label: 'Stock summary',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsStockView, P.inventoryStockRead),
		hidden: true
	},
	reportsStockPositions: {
		href: '/reports/stock-positions',
		label: 'Stock position',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsStockView, P.inventoryStockRead),
		hidden: true
	},
	reportsNearExpiries: {
		href: '/reports/near-expiries',
		label: 'Near expiry',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsStockView, P.inventoryStockRead),
		hidden: true
	},
	reportsDispatchRegisters: {
		href: '/reports/dispatch-registers',
		label: 'Dispatch register',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsDispatchView, P.dispatchRead),
		hidden: true
	},
	reportsFunnels: {
		href: '/reports/funnels',
		label: 'Lead funnel',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsCrmView, P.crmLeadsRead),
		hidden: true
	},
	reportsLostReasons: {
		href: '/reports/lost-reasons',
		label: 'Lost reasons',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsCrmView, P.crmLeadsRead),
		hidden: true
	},
	reportsLeadAgeings: {
		href: '/reports/lead-ageings',
		label: 'Lead ageing',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsCrmView, P.crmLeadsRead),
		hidden: true
	},
	reportsHourlyCalls: {
		href: '/reports/hourly-calls',
		label: 'Calls by hour',
		section: 'crm',
		context: 'own',
		access: allOf(P.reportsCrmView, P.crmLeadsRead),
		hidden: true
	},
	// Go: GET /sales-targets needs orders.orders.read; its orders scope (own / team / all) decides which
	// members the board lists, so a rep sees their own target and a manager their team's.
	reportsTargets: {
		href: '/reports/targets',
		label: 'Targets',
		section: 'crm',
		context: 'own',
		access: anyOf(P.ordersOrdersRead)
	},
	// Go: both PUT /sales-targets saves need orders.targets.manage (the Owner and Admin tier hold it through
	// tenant.admin); the "Set targets" view is guarded by it at the route, not only hidden in the section nav.
	reportsTargetsSet: {
		href: '/reports/targets/set',
		label: 'Set targets',
		section: 'crm',
		context: 'own',
		access: anyOf(P.ordersTargetsManage),
		hidden: true
	},
	// Own data needs no permission: Go answers any member with their own row (view_team widens it). The PUT
	// needs analytics.activity_targets.manage.
	reportsActivityTargets: {
		href: '/reports/activity-targets',
		label: 'Activity targets',
		section: 'crm',
		context: 'own',
		access: AUTHENTICATED
	},
	reportsActivityTargetsSet: {
		href: '/reports/activity-targets/set',
		label: 'Set activity targets',
		section: 'crm',
		context: 'own',
		access: anyOf(P.analyticsActivityTargetsManage),
		hidden: true
	},
	// Own data needs no permission: Go answers a member with their own scorecard and rank; view_team and
	// leaderboard.view widen what they see.
	reportsPerformance: {
		href: '/reports/performance',
		label: 'Performance',
		section: 'crm',
		context: 'own',
		access: AUTHENTICATED
	},
	reportsLeaderboard: {
		href: '/reports/leaderboard',
		label: 'Leaderboard',
		section: 'crm',
		context: 'own',
		access: AUTHENTICATED
	},
	reportsGrowth: {
		href: '/reports/growth',
		label: 'Growth',
		section: 'crm',
		context: 'own',
		access: anyOf(P.reportsGrowthView)
	},
	// Go: GET /dispatch/consignment-notes/{id} needs dispatch.consignment_notes.read|manage; the orders scope
	// (read_team / read_all) narrows WHICH notes (ADR 0076 N-9). Dispatch and accounts roles hold read_all.
	// Own company only: an operator inside a company has Home, Leads, Orders, Stock and Companies (spec 6.5).
	dispatch: {
		href: '/dispatch',
		label: 'Dispatch',
		section: 'crm',
		context: 'own',
		access: anyOf(P.dispatchRead, P.dispatchManage)
	},
	// Own tasks need no permission; read_team and read_all widen which tasks.
	tasks: {
		href: '/tasks',
		label: 'Tasks',
		section: 'crm',
		context: 'own',
		access: AUTHENTICATED
	},
	tasksSeries: {
		href: '/tasks/series',
		label: 'Recurring tasks',
		section: 'crm',
		context: 'own',
		access: AUTHENTICATED
	},
	// Marketplace: buy verified leads. One route (`/marketplace/[view]/[[id]]`), so the server guard resolves the app's
	// root entry (any of its three reads); each view's own permission decides its `SectionNav` tab, and the page's load
	// refuses a view the caller may not read (Go's gate behind it). Own company only: Go answers a purchase 403 in an
	// operator scope, and the scope's company is not the operator's to shop for.
	marketplace: {
		href: '/marketplace',
		label: 'Marketplace',
		section: 'main',
		context: 'own',
		access: anyOf(P.marketplaceLeadsBrowse, P.marketplacePurchasesRead, P.marketplaceWalletRead)
	},
	// Supply: LeadKart staff verify the contacts that become marketplace leads. Platform names only (Go never implies
	// them to a company), so no company dock holds it; own context, like Marketplace.
	supply: {
		href: '/supply',
		label: 'Supply',
		section: 'main',
		context: 'own',
		access: anyOf(P.platformUnverifiedContactsManage, P.platformMarketplaceCatalogueManage),
		// Pilots opens companies, so it takes both permissions
		orAccess: allOf(P.platformLeadEntitlementsManage, P.platformTenantsView)
	},
	supplyPilots: {
		href: '/supply/pilots',
		label: 'Pilots',
		section: 'main',
		context: 'own',
		access: allOf(P.platformLeadEntitlementsManage, P.platformTenantsView),
		hidden: true
	},
	supplyUpload: {
		href: '/supply/upload',
		label: 'Upload contacts',
		section: 'main',
		context: 'own',
		access: anyOf(P.platformUnverifiedContactsManage),
		hidden: true
	},
	// Purchase: the supplier side. One route (`/purchase/[section]/[[id]]`), so the server guard resolves the app's
	// root entry (any purchase read); each section below decides its own tab (and the page's own load refuses a
	// section the caller may not read, with Go's gate behind it). Own company only, like Dispatch.
	purchase: {
		href: '/purchase',
		label: 'Purchase',
		section: 'crm',
		context: 'own',
		access: anyOf(
			P.purchaseSuppliersRead,
			P.purchaseOrdersRead,
			P.purchaseBillsRead,
			P.purchasePaymentsRead,
			P.purchaseMaterialsRead,
			P.purchaseJobworkRead
		),
		hidden: true
	},
	purchaseOrders: {
		href: '/purchase/orders',
		label: 'Orders',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchaseOrdersRead)
	},
	purchaseReceipts: {
		href: '/purchase/receipts',
		label: 'Goods in',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchaseOrdersRead)
	},
	purchaseBills: {
		href: '/purchase/bills',
		label: 'Bills',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchaseBillsRead)
	},
	purchasePayables: {
		href: '/purchase/payables',
		label: 'Payables',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchasePaymentsRead)
	},
	purchasePayments: {
		href: '/purchase/payments',
		label: 'Payments',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchasePaymentsRead)
	},
	purchaseReturns: {
		href: '/purchase/returns',
		label: 'Returns',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchaseBillsRead)
	},
	purchaseSuppliers: {
		href: '/purchase/suppliers',
		label: 'Suppliers',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchaseSuppliersRead)
	},
	// Go: POST /purchase/suppliers/bulk and GET /imports?kind=suppliers need purchase.suppliers.import (Administrator
	// tier): the suppliers import page.
	purchaseImport: {
		href: '/purchase/import',
		label: 'Import',
		section: 'crm',
		context: 'own',
		access: anyOf(IMPORT.purchase),
		hidden: true
	},
	purchaseMaterials: {
		href: '/purchase/materials',
		label: 'Packing material',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchaseMaterialsRead)
	},
	// what is under its reorder level and not on order, with its last supplier (Go: `purchase.orders.read`)
	purchaseReorder: {
		href: '/purchase/reorder',
		label: 'Reorder',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchaseOrdersRead)
	},
	purchaseJobWork: {
		href: '/purchase/job-work',
		label: 'Job work',
		section: 'crm',
		context: 'own',
		access: anyOf(P.purchaseJobworkRead)
	},
	// Purchase's Import inbox: the suppliers a workbook import held to fix (purchase.suppliers.import; as Payments').
	purchaseImportInbox: {
		href: '/purchase/import-inbox',
		label: 'Import inbox',
		section: 'crm',
		context: 'own',
		access: anyOf(IMPORT.purchase)
	},

	// The Approvals app: permission requests (Identity) and quotation discounts and write-offs (Orders), one inbox.
	// Go answers tenant_scope_not_supported on every permission-request and approvals route in tenant context.
	// Submitting a permission request needs identity.meta.request_permission_elevation (ACTION.requestSubmit).
	approvals: {
		href: '/approvals',
		label: 'Approvals',
		section: 'account',
		context: 'own',
		// Go lets any signed-in member list and read their own requests, and decides who may decide each one
		// (the reporting chain, rank, the kind's permission, the limit): the page is open to everyone, the
		// buttons are Go's answer.
		access: AUTHENTICATED
	},
	account: {
		href: '/settings/account',
		label: 'Account',
		section: 'account',
		context: 'both',
		access: AUTHENTICATED
	}
} as const satisfies Record<string, NavRoute>;
export type NavRouteKey = keyof typeof NAV_ROUTES;

const SECTIONS: ReadonlyArray<{ id: NavSectionId; title?: string }> = [
	{ id: 'main' },
	{ id: 'operator', title: 'Operator' },
	{ id: 'tenantContext', title: 'Tenant context' },
	{ id: 'administration', title: 'Administration' },
	{ id: 'crm', title: 'CRM' },
	{ id: 'account', title: 'Account' }
];

/** THE context rule: does this entry exist in the caller's current context? (guards, the dock and form actions) */
export function contextMatches(
	route: { readonly context: NavContext },
	inTenantContext: boolean
): boolean {
	return route.context === 'both' || (route.context === 'scope') === inTenantContext;
}

/**
 * Does the caller hold what the entry's access rule asks, whatever context they are in? The one
 * permission rule behind `canSee`; also what decides "may this caller act in a tenant context" (the
 * `scope` entry: the endpoint that enters one and the layout that drops one the caller can no longer hold).
 */
export function meetsAccess(
	caps: Caps,
	route: { readonly access: AccessRule; readonly orAccess?: AccessRule },
	inTenantContext = false
): boolean {
	if (!caps) return false;
	const { access, orAccess } = route;
	if (orAccess && meetsAccess(caps, { access: orAccess }, inTenantContext)) return true;
	if (access.kind === 'authenticated') return true;
	if (access.kind === 'all')
		return access.permissions.every((permission) => can(caps, permission, inTenantContext));
	return canAny(caps, access.permissions, inTenantContext);
}

export function canSee(caps: Caps, route: NavRoute, inTenantContext = false): boolean {
	return contextMatches(route, inTenantContext) && meetsAccess(caps, route, inTenantContext);
}

interface VisibleNavItem {
	key: NavRouteKey;
	href: ResolvedPathname;
	label: string;
}
export interface VisibleNavSection {
	id: NavSectionId;
	title?: string;
	items: VisibleNavItem[];
}

/** Every entry the caller may see, grouped; empty sections dropped. Hidden (guard-only) entries excluded. */
export function visibleNav(caps: Caps, inTenantContext = false): VisibleNavSection[] {
	const entries = Object.entries(NAV_ROUTES) as Array<[NavRouteKey, NavRoute]>;
	return SECTIONS.map((s) => ({
		id: s.id,
		title: s.title,
		items: entries
			.filter(([, r]) => r.section === s.id && !r.hidden && canSee(caps, r, inTenantContext))
			.map(([key, r]) => ({ key, href: r.href, label: r.label }))
	})).filter((s) => s.items.length > 0);
}

/**
 * Is `href` the current page or an ancestor of it? An exact match or a `${href}/` prefix, so `/leads`
 * is active for `/leads/1` but not for `/leads-archive` (the one matcher the section tabs use).
 */
export function isNavActive(pathname: string, href: string): boolean {
	return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * `isNavActive` for a link as `resolve()` wrote it: during the server render Kit resolves to a path relative to the
 * page (`../leads/all`), so the href is read against the page's URL first. Server and browser then agree on the
 * current item (else the hydrated page marks it a moment later and the row moves).
 */
export function isNavActiveAt(url: Pick<URL, 'href' | 'pathname'>, href: string): boolean {
	return isNavActive(url.pathname, new URL(href, url.href).pathname);
}

/** The nav route guarding `pathname` (longest href prefix), or null. */
export function routeForPath(pathname: string): NavRoute | null {
	return matchRoute(pathname)?.[1] ?? null;
}

function matchRoute(pathname: string): [NavRouteKey, NavRoute] | null {
	let best: [NavRouteKey, NavRoute] | null = null;
	for (const entry of Object.entries(NAV_ROUTES) as Array<[NavRouteKey, NavRoute]>) {
		const r = entry[1];
		if (
			(pathname === r.href || pathname.startsWith(`${r.href}/`)) &&
			(!best || r.href.length > best[1].href.length)
		)
			best = entry;
	}
	return best;
}

/**
 * The app catalogue: what the dock, the phone tab bar and the breadcrumbs list. Built FROM
 * `NAV_ROUTES` (an app names route keys; it is visible when any of them `canSee`), so access
 * rules live in one place. Icons live in `nav-icons.ts` (`APP_ICONS`), keeping this module pure.
 */
export interface AppLink {
	readonly label: string;
	readonly href: ResolvedPathname;
	readonly access: AccessRule;
	/** Where the entry exists when that differs from its app (New role works inside a company, Team does not). */
	readonly context?: NavContext;
}
export interface App {
	readonly key: AppKey;
	readonly label: string;
	/** Where the app exists: 'own' apps vanish while an operator acts inside another company. */
	readonly context: NavContext;
	/** Every route key the app owns (its section views; hidden ones guard a sub-tree). */
	readonly routes: readonly NavRouteKey[];
	/** Higher = earlier in the phone tab bar (the top four show). */
	readonly phonePriority: number;
	/** Section entries that are not a route of their own (a filtered view of a route owned elsewhere). */
	readonly links?: readonly AppLink[];
	/** Creates that exist as routes today; each reads that route's access rule. */
	/** `op`: the Go operation the form ends in, when an impersonation session is refused it. */
	readonly create?: readonly (AppLink & { readonly op?: Operation })[];
	/** Badge source. No app has one yet. */
	readonly count?: () => Promise<{ n: number; urgent: boolean } | null>;
}

export const APPS: readonly App[] = [
	{
		key: 'home',
		label: 'Home',
		context: 'both',
		routes: ['home', 'homeCompleteness'],
		phonePriority: 100
	},
	{
		key: 'leads',
		label: 'Leads',
		context: 'both',
		routes: [
			'leads',
			'leadsCalls',
			'leadsImport',
			'leadsImportInbox',
			'leadsRules',
			'leadsSettings'
		],
		phonePriority: 90,
		// each create is the app's own button's rule (LeadsApp: ACTION.leadManage), landing with ?new=1 (createNewParam)
		create: [{ label: 'New lead', href: '/leads/all?new=1', access: anyOf(...ACTION.leadManage) }]
	},
	{
		key: 'orders',
		label: 'Orders',
		context: 'both',
		routes: ['orders', 'quotations', 'invoices', 'schemes'],
		phonePriority: 80,
		create: [
			{
				label: 'New quotation',
				href: '/orders/quotations?new=1',
				access: anyOf(...ACTION.quotationManage)
			}
		]
	},
	{
		key: 'payments',
		label: 'Payments',
		context: 'both',
		routes: [
			'payments',
			'paymentsImport',
			'paymentsImportCustomers',
			'paymentsImportOpenBills',
			'paymentsImportInbox'
		],
		phonePriority: 65,
		create: [
			{
				label: 'Record receipt',
				href: '/payments/customers?new=1',
				access: anyOf(P.ordersPaymentsRecord)
			},
			{
				label: 'Record cheque',
				href: '/payments/post-dated?new=1',
				access: anyOf(P.ordersPaymentsRecord)
			}
		]
	},
	{
		key: 'marketplace',
		label: 'Marketplace',
		context: 'own',
		routes: ['marketplace'],
		// between Payments and Stock: Leads and Orders stay above it in a manager's tab bar
		phonePriority: 62,
		create: [
			{
				label: 'Buy leads',
				href: '/marketplace/browse',
				access: anyOf(P.marketplaceLeadsPurchase),
				context: 'own',
				op: 'POST /v1/marketplace/purchases'
			}
		]
	},
	{
		key: 'stock',
		label: 'Stock',
		context: 'both',
		routes: ['inventory', 'stockCounts', 'inventoryImport', 'stockImportInbox'],
		phonePriority: 60,
		create: [
			{
				label: 'Add medicine',
				href: '/inventory/medicines?new=1',
				access: anyOf(...ACTION.catalogManage)
			}
		]
	},
	{ key: 'dispatch', label: 'Dispatch', context: 'own', routes: ['dispatch'], phonePriority: 55 },
	{
		key: 'purchase',
		label: 'Purchase',
		context: 'own',
		routes: [
			'purchase',
			'purchaseOrders',
			'purchaseReceipts',
			'purchaseBills',
			'purchasePayables',
			'purchasePayments',
			'purchaseReturns',
			'purchaseSuppliers',
			'purchaseImport',
			'purchaseMaterials',
			'purchaseReorder',
			'purchaseJobWork',
			'purchaseImportInbox'
		],
		// above Reports: buying is daily work, the reports are read now and then
		phonePriority: 47,
		create: [
			{
				label: 'New purchase order',
				href: '/purchase/orders?new=1',
				access: anyOf(P.purchaseOrdersManage),
				context: 'own'
			},
			{
				label: 'New supplier',
				href: '/purchase/suppliers?new=1',
				access: anyOf(P.purchaseSuppliersManage),
				context: 'own'
			},
			{
				label: 'Enter bill',
				href: '/purchase/bills?new=1',
				access: anyOf(P.purchaseBillsManage),
				context: 'own'
			},
			{
				label: 'Book goods in',
				href: '/purchase/receipts?new=1',
				access: anyOf(P.purchaseReceiptsManage),
				context: 'own'
			}
		]
	},
	// below Reports on a phone: it must not push an app a role works in all day out of the tab bar
	{
		key: 'tasks',
		label: 'Tasks',
		context: 'own',
		routes: ['tasks', 'tasksSeries'],
		phonePriority: 42
	},
	{
		key: 'reports',
		label: 'Reports',
		context: 'own',
		routes: [
			'reportsCatalogue',
			'reportsSalesRegister',
			'reportsDayBook',
			'reportsGstr1',
			'reportsGstr3b',
			'reportsPurchaseRegister',
			'reportsPurchaseLines',
			'reportsItcSummary',
			'reportsSalesLines',
			'reportsSalesBatches',
			'reportsScheduledDrugSales',
			'reportsCollections',
			'reportsReceivableAgeings',
			'reportsDiscountsWriteOffs',
			'reportsChequeBounces',
			'reportsMsmeOutstandings',
			'reportsStockSummaries',
			'reportsStockPositions',
			'reportsNearExpiries',
			'reportsDispatchRegisters',
			'reportsFunnels',
			'reportsLostReasons',
			'reportsLeadAgeings',
			'reportsHourlyCalls',
			'reportsTargets',
			'reportsTargetsSet',
			'reportsActivityTargets',
			'reportsActivityTargetsSet',
			'reportsPerformance',
			'reportsLeaderboard',
			'reportsGrowth'
		],
		phonePriority: 45
	},
	{
		key: 'team',
		label: 'Team',
		context: 'own',
		routes: [
			'team',
			'teamImport',
			'roles',
			'teamAttendance',
			'teamRegister',
			'teamCorrections',
			'teamSignIns',
			'teamLeave',
			'teamLeaveBalances',
			'teamToday',
			'teamReports',
			'teamReviews',
			'teamHolidays',
			'teamSettings',
			'roleNew'
		],
		phonePriority: 50,
		links: [
			{
				label: 'To approve',
				href: NAV_ROUTES.approvals.href,
				access: anyOf(
					P.identityRolesApprove,
					P.ordersDiscountsApprove,
					P.ordersWriteOffsApprove,
					P.inventoryStockApprove
				)
			}
		],
		create: [
			{
				label: 'New role',
				href: NAV_ROUTES.roleNew.href,
				access: NAV_ROUTES.roleNew.access,
				context: NAV_ROUTES.roleNew.context
			}
		]
	},
	{
		key: 'companies',
		label: 'Companies',
		context: 'both',
		routes: [
			'tenants',
			'scope',
			'scopeProfile',
			'scopeMembers',
			'scopeMembersImport',
			'scopeRoles',
			'scopeActivity',
			'scopeSettings',
			'scopeMarketplace',
			'platformAudit'
		],
		phonePriority: 70
	},
	// LeadKart staff only, own context: never in a company's dock or an operator's scope
	{
		key: 'supply',
		label: 'Supply',
		context: 'own',
		routes: ['supply', 'supplyUpload', 'supplyPilots'],
		phonePriority: 35
	},
	// own: inside a company the dock is Home, Companies, Leads, Orders, Stock (spec 6.5), not People
	{
		key: 'people',
		label: 'People',
		context: 'own',
		routes: ['persons', 'staffEmailChanges'],
		phonePriority: 30
	},
	// Settings is last in every dock: the rule before it separates "the work" from "me and my account"
	{
		key: 'settings',
		label: 'Settings',
		context: 'own',
		routes: [
			'tenantSettings',
			'tenantRules',
			'tenantDocuments',
			'tenantLicences',
			'tenantActivity',
			'tenantBankAccounts',
			'tenantGstRates',
			'tenantDrugSchedules',
			'companyImport',
			'approvals',
			'account'
		],
		phonePriority: 40
	}
];

/**
 * The apps the caller may open in their current context, in catalogue order. A guard-only (hidden) route
 * opens nothing, so it never makes an app visible on its own (a quotations-only holder is not shown Orders).
 */
export function visibleApps(caps: Caps, inTenantContext = false): App[] {
	return APPS.filter(
		(a) =>
			contextMatches(a, inTenantContext) &&
			a.routes.some((k) => {
				const route: NavRoute = NAV_ROUTES[k];
				return !route.hidden && canSee(caps, route, inTenantContext);
			})
	);
}

/** The creates the caller may use now (the top bar's New menu): each by its own context and access rule. */
export function visibleCreates(
	caps: Caps,
	inTenantContext = false
): Array<AppLink & { app: AppKey }> {
	return APPS.flatMap((a) =>
		(a.create ?? [])
			.filter((c) => {
				// the list it lands on must open for this person too (manage without read is refused by the route)
				const landing = routeForPath(c.href.split('?')[0] ?? c.href);
				return (
					contextMatches({ context: c.context ?? a.context }, inTenantContext) &&
					(c.op === undefined || offers(caps, c.op)) &&
					meetsAccess(caps, c, inTenantContext) &&
					(landing === null || meetsAccess(caps, landing, inTenantContext))
				);
			})
			.map((c) => ({ ...c, app: a.key }))
	);
}

/** The app owning `pathname` (via the longest-prefix nav route), or null. */
export function appForPath(pathname: string): App | null {
	const key = matchRoute(pathname)?.[0];
	return (key && APPS.find((a) => a.routes.includes(key))) || null;
}

/**
 * Where opening the app lands (the dock, the tab bar and the `g` chords): the first section this caller
 * can actually open, so nobody is bounced by a guard (a member's Settings is Permission requests, not
 * Tenant Settings). Without capabilities, the app's first route.
 */
export function appHref(app: App, caps?: Caps, inTenantContext = false): ResolvedPathname {
	return (
		appSections(app, caps, inTenantContext)[0]?.href ??
		NAV_ROUTES[app.routes[0] as NavRouteKey].href
	);
}

/** The section nav of the app `key` (the apps' own views read the one list, never repeat an access rule). */
export function appViews(
	key: AppKey,
	caps: Caps,
	inTenantContext = false
): Array<{ label: string; href: ResolvedPathname }> {
	const app = APPS.find((a) => a.key === key);
	return app ? appSections(app, caps, inTenantContext) : [];
}

/**
 * The routes of `keys` the caller may open now, as section-nav items, in that order (hidden ones never). An app whose
 * own views are not routes of the table (Stock's medicine lists) adds its route views (the Import inbox) with it.
 */
export function visibleViews(
	keys: readonly NavRouteKey[],
	caps: Caps,
	inTenantContext = false
): Array<{ label: string; href: ResolvedPathname }> {
	return keys
		.map((k) => NAV_ROUTES[k] as NavRoute)
		.filter((r) => !r.hidden && canSee(caps, r, inTenantContext))
		.map(({ label, href }) => ({ label, href }));
}

/**
 * The section nav of an app whose list views are not routes of the table (Stock's medicine lists, Payments' lists): those
 * views for a caller who may open the app's route `app`, then its route views `routes` (the Import inbox) the caller
 * may open. One rule for each piece: the app's entry decides the lists, each route's own entry decides itself.
 */
export function listViews<H extends string>(
	app: NavRouteKey,
	lists: ReadonlyArray<{ label: string; href: H }>,
	routes: readonly NavRouteKey[],
	caps: Caps,
	inTenantContext = false
): Array<{ label: string; href: H | ResolvedPathname }> {
	return [
		...(canSee(caps, NAV_ROUTES[app], inTenantContext) ? lists : []),
		...visibleViews(routes, caps, inTenantContext)
	];
}

/** An app's section nav for the caller: its visible, listed routes, then its filtered links. */
export function appSections(
	app: App,
	caps: Caps,
	inTenantContext = false
): Array<{ label: string; href: ResolvedPathname }> {
	const links = (app.links ?? []).filter((l) => meetsAccess(caps, l, inTenantContext));
	return [
		...visibleViews(app.routes, caps, inTenantContext),
		...links.map(({ label, href }) => ({ label, href }))
	];
}
