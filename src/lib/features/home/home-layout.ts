/**
 * Which Home a caller gets and which cards it lists for them.
 *
 * Which Home is a layout choice, not an authorisation (like the tier in the old dashboard): every card is still
 * gated by `can`, here and again in Go, which leaves a card the caller may not see out of the answer.
 */
import { canAny, P, type Capabilities } from '#lib/features/auth/index.ts';
import type { AppKey } from '#lib/config/nav.ts';
import type { HomeKind, HomeWidgets, WidgetKey } from './schemas.ts';

type Caps = Capabilities | null | undefined;

/** The four Homes of the design, plus the LeadKart-staff Home (companies, not a campus). */
export type HomeVariant = 'platform' | HomeKind;

export function homeVariantOf(caps: Caps): HomeVariant {
	if (caps?.is_platform) return 'platform';
	if (caps?.tier === 'owner' || caps?.tier === 'admin') return 'owner';
	if (canAny(caps, [P.crmLeadsRead])) return 'rep';
	if (canAny(caps, [P.ordersPaymentsRead, P.ordersInvoicesRead])) return 'accounts';
	return 'office';
}

/** A card on the grid: what it shows, how many of the 12 columns it takes, and who may see it. */
export interface WidgetSlot {
	readonly key: WidgetKey;
	readonly span: number;
	/** Any one of these (the permission Go gates the widget with). */
	readonly requires: readonly string[];
	/** Taller than one row on the wide grid (Today beside the campus). */
	readonly tall?: true;
	/** The app whose pebble heads the card. */
	readonly app: AppKey;
}

const slot = (
	key: WidgetKey,
	app: AppKey,
	span: number,
	requires: readonly string[],
	tall?: true
): WidgetSlot => ({ key, app, span, requires, ...(tall ? { tall } : {}) });

/** Each Home's cards in reading order, with the spans of the reference (8 + 4, then 5 + 4 + 3, then 4 + 4 + 4). */
export const HOME_LAYOUT: Record<HomeKind, readonly WidgetSlot[]> = {
	owner: [
		slot('campus', 'home', 8, [P.ordersOrdersRead, P.crmLeadsRead, P.inventoryStockRead]),
		slot('today', 'home', 4, [P.crmLeadsRead, P.ordersOrdersRead, P.inventoryStockRead], true),
		slot('sales_target', 'reports', 5, [P.ordersOrdersReadAll]),
		slot('payments_age', 'payments', 4, [P.ordersPaymentsRead]),
		slot('approvals', 'team', 3, [P.identityRolesApprove]),
		slot('top_products', 'stock', 4, [P.inventoryCatalogRead]),
		slot('team_performance', 'team', 4, [P.identityUsersView]),
		slot('orders_month', 'orders', 4, [P.ordersOrdersReadAll]),
		slot('recent_activity', 'home', 4, [P.identityUsersView])
	],
	office: [
		slot('campus', 'home', 8, [P.ordersOrdersRead, P.inventoryStockRead, P.dispatchRead]),
		slot('today', 'home', 4, [P.ordersOrdersRead, P.inventoryStockRead, P.dispatchRead], true),
		slot('packing_progress', 'stock', 5, [P.ordersOrdersRead]),
		slot('stock_alerts', 'stock', 4, [P.inventoryStockRead]),
		slot('on_the_road', 'dispatch', 3, [P.dispatchRead])
	],
	rep: [
		slot('route', 'leads', 8, [P.crmLeadsRead]),
		slot('next_visit', 'leads', 4, [P.crmLeadsRead]),
		slot('follow_ups', 'leads', 4, [P.crmLeadsRead]),
		slot('target', 'reports', 4, [P.ordersOrdersRead]),
		slot('my_orders', 'orders', 4, [P.ordersOrdersRead])
	],
	accounts: [
		slot('payments_age', 'payments', 4, [P.ordersPaymentsRead]),
		slot('collections', 'payments', 4, [P.ordersPaymentsRead]),
		slot('today', 'home', 4, [P.ordersInvoicesRead, P.ordersPaymentsRead]),
		slot('invoices_to_raise', 'orders', 6, [P.ordersInvoicesRead]),
		slot('payment_reminders', 'payments', 6, [P.ordersPaymentsRead])
	]
};

/**
 * The cards to draw, in order: those the caller may see AND that Go sent. A card whose key is missing from the
 * answer is not drawn (Go leaves out what the caller may not see); a card the caller may not see is not drawn even if
 * the answer carried it. Nothing is rendered locked.
 */
export function visibleSlots(
	kind: HomeKind,
	widgets: HomeWidgets,
	caps: Caps,
	inTenantContext = false
): WidgetSlot[] {
	return HOME_LAYOUT[kind].filter(
		(s) => widgets[s.key] !== undefined && canAny(caps, s.requires, inTenantContext)
	);
}
