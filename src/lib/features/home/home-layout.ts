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

/**
 * The cards the web reads itself rather than from Go's summary: the rep's reminders are the leads gateway's
 * `GET /crm/reminders?responsible=me` (theirs, plus a leaver's they now answer for as the manager), which the summary's
 * follow-ups (the assignee's own, due today) do not hold.
 */
export type WebCardKey = 'my_reminders';
export const WEB_CARDS: ReadonlySet<WebCardKey> = new Set<WebCardKey>(['my_reminders']);

/** Any card a Home can draw: one of Go's widgets, or one the web reads itself. */
export type CardKey = WidgetKey | WebCardKey;

/** A card on the grid: what it shows, how many of the 12 columns and how many rows it takes. */
export interface WidgetSlot {
	readonly key: CardKey;
	readonly span: number;
	/** Rows it spans on the 12 columns (1 when absent); narrower grids stack every card one row tall. */
	readonly rows?: number;
	/** The app whose pebble heads the card. */
	readonly app: AppKey;
}

const slot = (key: CardKey, app: AppKey, span: number, rows?: number): WidgetSlot =>
	rows === undefined ? { key, app, span } : { key, app, span, rows };

/**
 * Each Home's cards in reading order. The grid places them densely on 12 columns and its rows share the screen's
 * height (Screen fit, owner rule: no document scroll from 1280 x 585 up, nothing hidden), so the layout is chosen
 * for its ROW COUNT: every row a Home adds makes each of its cards shorter. A unit test packs each Home as the grid
 * does and pins whole rows with no hole, in both views, and the row counts below.
 *
 * The reference let the campus fill the first screen and the cards scroll under it; with no scroll, the campus
 * takes half the width and two rows, and the cards stand beside and under it at three columns each (the width a
 * meter, a list row and its chip need). Today keeps its two rows beside the campus where it has six lines.
 * - owner (3 rows): campus 6 x 2, Today 3 x 2, payments and approvals stacked beside them, then best sellers, the
 *   team, the month's orders and the activity under the campus. Widgets only: 2 rows (Today 3 x 2 and six cards).
 *   The reference's "sales against target" has no Go data (no targets), so it is not drawn.
 * - office (2 rows): campus 6 x 2, then Today, packing, stock alerts and the road two by two. Widgets only: 1 row.
 * - rep (1 row): next visit, follow-ups, my reminders, my orders. The reference's route (8) and target cards have no
 *   Go data (no geo, no targets); the rep has no Today in the reference, so Go's `today` is not drawn: the rep's
 *   today list is "my reminders".
 * - accounts (2 rows): 4 + 4 + 4, then 6 + 6, as the reference.
 */
export const HOME_LAYOUT: Record<HomeKind, readonly WidgetSlot[]> = {
	owner: [
		slot('campus', 'home', 6, 2),
		slot('today', 'home', 3, 2),
		slot('payments_age', 'payments', 3),
		slot('approvals', 'team', 3),
		slot('top_products', 'stock', 3),
		slot('team_performance', 'team', 3),
		slot('orders_month', 'orders', 3),
		slot('recent_activity', 'home', 3)
	],
	office: [
		slot('campus', 'home', 6, 2),
		slot('today', 'home', 3),
		slot('packing_progress', 'stock', 3),
		slot('stock_alerts', 'stock', 3),
		slot('on_the_road', 'dispatch', 3)
	],
	rep: [
		slot('next_visit', 'leads', 3),
		slot('follow_ups', 'leads', 3),
		slot('my_reminders', 'leads', 3),
		slot('my_orders', 'orders', 3)
	],
	accounts: [
		slot('payments_age', 'payments', 4),
		slot('collections', 'payments', 4),
		slot('today', 'home', 4),
		slot('invoices_to_raise', 'orders', 6),
		slot('payment_reminders', 'payments', 6)
	]
};

const isWebCard = (key: CardKey): key is WebCardKey => WEB_CARDS.has(key as WebCardKey);

/**
 * The cards to draw, in order: those Go sent, and the web's own. Go gates every widget by the caller's permissions
 * and leaves out what the caller may not see, so the web keeps no second copy of those gates (it would drift): an
 * absent key is not drawn, and nothing is rendered locked. A web card's own read answers for its gate (the rep Home
 * is the Home of a lead reader, `homeVariantOf`).
 */
export function visibleSlots(kind: HomeKind, widgets: HomeWidgets): WidgetSlot[] {
	return HOME_LAYOUT[kind].filter((s) => isWebCard(s.key) || widgets[s.key] !== undefined);
}

/** What Go sent for a card: its widget, or nothing for a card the web reads itself. */
export function cardData(widgets: HomeWidgets, key: CardKey): HomeWidgets[WidgetKey] | undefined {
	return isWebCard(key) ? undefined : widgets[key];
}

/** The world cards: the "world" view shows them with the widgets, the "widgets" view leaves them out. */
export const WORLD_KEYS: ReadonlySet<CardKey> = new Set<CardKey>(['campus']);

/**
 * Only a Home whose layout has a world card offers the choice between the world and the widgets; for the others
 * both views would be the same cards. Read from the layout, so the two cannot drift apart.
 */
export function hasWorld(kind: HomeKind): boolean {
	return HOME_LAYOUT[kind].some((s) => WORLD_KEYS.has(s.key));
}
