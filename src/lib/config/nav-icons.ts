/**
 * Icons for the entries of `nav.ts`. Client renderers only (the nav config
 * itself stays pure so server guards can import it). `Record<NavRouteKey, …>`
 * makes a new route without an icon a type error.
 */
import {
	Activity,
	Boxes,
	Building2,
	ClipboardList,
	Coins,
	FileText,
	Tag,
	House,
	IndianRupee,
	Inbox,
	ListTodo,
	Layers,
	LayoutDashboard,
	Mail,
	PackageCheck,
	PhoneCall,
	Repeat,
	RotateCcw,
	Settings,
	ShieldCheck,
	ShoppingBag,
	ShoppingCart,
	TrendingUp,
	Truck,
	UserCog,
	Users,
	Store,
	Upload,
	UsersRound,
	type LucideIcon
} from '#lib/icons/index.ts';
import type { AppKey, NavRouteKey } from './nav.ts';

/**
 * The dock / tab bar glyph of each app (the future apps already have one, so they cost no edit here).
 * Home has none on purpose: its pebble is the LeadKart mark, which `AppPebble` draws when no icon is
 * given (the dock, the tab bar and the New menu); the crumb's Home step uses a house (`HOME_CRUMB_ICON`).
 */
export const APP_ICONS: Partial<Record<AppKey, LucideIcon>> = {
	leads: Users,
	orders: ShoppingCart,
	stock: Boxes,
	dispatch: Truck,
	tasks: ListTodo,
	purchase: ShoppingBag,
	payments: Coins,
	marketplace: Store,
	supply: PhoneCall,
	reports: TrendingUp,
	team: UserCog,
	settings: Settings,
	companies: Building2,
	people: UsersRound
};

/** The Home step of the breadcrumb: a house, not the brand mark. */
export const HOME_CRUMB_ICON: LucideIcon = House;

export const NAV_ICONS: Record<NavRouteKey, LucideIcon> = {
	home: LayoutDashboard,
	// "Complete your data": what the records miss, a list to work down (a hidden route: only its breadcrumb draws it)
	homeCompleteness: ClipboardList,
	tenants: Building2,
	persons: UsersRound,
	staffEmailChanges: Mail,
	platformAudit: ShieldCheck,
	scope: Building2,
	scopeProfile: Building2,
	scopeMembers: Users,
	scopeMembersImport: Users,
	scopeRoles: UserCog,
	scopeActivity: Activity,
	scopeSettings: Settings,
	scopeMarketplace: Store,
	tenantSettings: Settings,
	tenantRules: Settings,
	tenantDocuments: Settings,
	tenantLicences: Settings,
	tenantActivity: Activity,
	tenantBankAccounts: Settings,
	tenantGstRates: Settings,
	tenantDrugSchedules: Settings,
	companyImport: Settings,
	roleNew: ShieldCheck,
	team: Users,
	teamImport: Users,
	supplyUpload: Upload,
	supplyPilots: Building2,
	roles: ShieldCheck,
	leads: Users,
	orders: ShoppingCart,
	payments: Coins,
	leadsImport: Users,
	leadsImportInbox: Inbox,
	leadsRules: Repeat,
	paymentsImport: Coins,
	paymentsImportCustomers: Coins,
	paymentsImportOpenBills: Coins,
	paymentsImportInbox: Inbox,
	quotations: FileText,
	schemes: Tag,
	invoices: FileText,
	inventory: Boxes,
	stockCounts: ClipboardList,
	stockImportInbox: Inbox,
	inventoryImport: Boxes,
	dispatch: Truck,
	tasks: ListTodo,
	marketplace: Store,
	supply: PhoneCall,
	purchase: ShoppingBag,
	purchaseOrders: ClipboardList,
	purchaseReceipts: PackageCheck,
	purchaseBills: FileText,
	purchasePayables: IndianRupee,
	purchasePayments: Coins,
	purchaseReturns: RotateCcw,
	purchaseSuppliers: UsersRound,
	purchaseImport: UsersRound,
	purchaseMaterials: Boxes,
	purchaseJobWork: Layers,
	purchaseReorder: Repeat,
	purchaseImportInbox: Inbox,
	reportsTargets: TrendingUp,
	reportsTargetsSet: TrendingUp,
	approvals: Inbox,
	account: ShieldCheck
};
