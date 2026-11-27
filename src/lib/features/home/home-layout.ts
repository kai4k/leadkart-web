/**
 * Which Home a caller gets and which cards it lists for them.
 *
 * Which Home is a layout choice, not an authorisation (like the tier in the old dashboard): Go gates every card and
 * leaves a card the caller may not see out of the answer.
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

/** A card on the grid: what it shows and how many of the 12 columns it takes. */
export interface WidgetSlot {
	readonly key: WidgetKey;
	readonly span: number;
	/** The app whose pebble heads the card. */
	readonly app: AppKey;
}

const slot = (key: WidgetKey, app: AppKey, span: number): WidgetSlot => ({ key, app, span });

/**
 * Each Home's cards in reading order, packed into whole rows of the 12 columns (a unit test keeps them whole). Every
 * card is one row tall, as in the reference (Today sits beside the campus in the campus's row; a Today spanning two
 * rows left the next row 8 columns wide, so the office's 5 + 4 + 3 could not fit):
 * - owner: 8 + 4, then 4 + 4 + 4 twice. The reference's second row was "sales against target" 5 + payments 4 +
 *   approvals 3; Go stores no targets, so the row is payments, approvals and best sellers, 4 each.
 * - office: 8 + 4, then 5 + 4 + 3, as the reference.
 * - rep: 4 + 4 + 4. The reference's route (8) and target cards have no Go data (no geo, no targets), and the rep Home
 *   has no Today in the reference ("next visit, my follow-ups, my target, my orders"), so Go's `today` is not drawn.
 * - accounts: 4 + 4 + 4, then 6 + 6, as the reference.
 */
export const HOME_LAYOUT: Record<HomeKind, readonly WidgetSlot[]> = {
	owner: [
		slot('campus', 'home', 8),
		slot('today', 'home', 4),
		slot('payments_age', 'payments', 4),
		slot('approvals', 'team', 4),
		slot('top_products', 'stock', 4),
		slot('team_performance', 'team', 4),
		slot('orders_month', 'orders', 4),
		slot('recent_activity', 'home', 4)
	],
	office: [
		slot('campus', 'home', 8),
		slot('today', 'home', 4),
		slot('packing_progress', 'stock', 5),
		slot('stock_alerts', 'stock', 4),
		slot('on_the_road', 'dispatch', 3)
	],
	rep: [
		slot('next_visit', 'leads', 4),
		slot('follow_ups', 'leads', 4),
		slot('my_orders', 'orders', 4)
	],
	accounts: [
		slot('payments_age', 'payments', 4),
		slot('collections', 'payments', 4),
		slot('today', 'home', 4),
		slot('invoices_to_raise', 'orders', 6),
		slot('payment_reminders', 'payments', 6)
	]
};

/**
 * The cards to draw, in order: those Go sent. Go gates every widget by the caller's permissions and leaves out what
 * the caller may not see, so the web keeps no second copy of those gates (it would drift): an absent key is not
 * drawn, and nothing is rendered locked.
 */
export function visibleSlots(kind: HomeKind, widgets: HomeWidgets): WidgetSlot[] {
	return HOME_LAYOUT[kind].filter((s) => widgets[s.key] !== undefined);
}

/** The world cards: the "world" view shows them with the widgets, the "widgets" view leaves them out. */
export const WORLD_KEYS: ReadonlySet<WidgetKey> = new Set<WidgetKey>(['campus']);

/**
 * Only a Home whose layout has a world card offers the choice between the world and the widgets; for the others
 * both views would be the same cards. Read from the layout, so the two cannot drift apart.
 */
export function hasWorld(kind: HomeKind): boolean {
	return HOME_LAYOUT[kind].some((s) => WORLD_KEYS.has(s.key));
}
