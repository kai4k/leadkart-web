/**
 * Icons for the entries of `nav.ts`. Client renderers only (the nav config
 * itself stays pure so server guards can import it). `Record<NavRouteKey, …>`
 * makes a new route without an icon a type error.
 */
import {
	Activity,
	Boxes,
	Building2,
	Coins,
	FileText,
	Inbox,
	LayoutDashboard,
	Search,
	Settings,
	ShieldCheck,
	ShoppingCart,
	TrendingUp,
	Truck,
	UserCog,
	Users,
	type LucideIcon
} from '#lib/icons/index.ts';
import type { AppKey, NavRouteKey } from './nav.ts';

/** The dock / tab bar glyph of each app (the future apps already have one, so they cost no edit here). */
export const APP_ICONS: Record<AppKey, LucideIcon> = {
	home: LayoutDashboard,
	leads: Users,
	orders: ShoppingCart,
	stock: Boxes,
	dispatch: Truck,
	payments: Coins,
	reports: TrendingUp,
	team: UserCog,
	settings: Settings,
	companies: Building2,
	people: Search
};

export const NAV_ICONS: Record<NavRouteKey, LucideIcon> = {
	dashboard: LayoutDashboard,
	tenants: Building2,
	persons: Search,
	scope: Building2,
	scopeProfile: Building2,
	scopeMembers: Users,
	scopeRoles: UserCog,
	scopeActivity: Activity,
	scopeSettings: Settings,
	tenantSettings: Settings,
	roleNew: ShieldCheck,
	team: Users,
	roles: ShieldCheck,
	leads: Users,
	orders: ShoppingCart,
	quotations: FileText,
	inventory: Boxes,
	permissionRequests: Inbox,
	account: ShieldCheck
};
