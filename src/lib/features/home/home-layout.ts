/**
 * Which Home a caller gets and which cards it lists for them.
 *
 * Which Home is a layout choice, not an authorisation (like the tier in the old dashboard): Go gates every card and
 * leaves a card the caller may not see out of the answer.
 */
import { canAny, P, type Capabilities } from '#lib/features/auth/index.ts';
import type { AppKey } from '#lib/config/nav.ts';
import type { HomeKind, HomeLayoutDto, HomeWidgets, WidgetKey } from './schemas.ts';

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
 * follow-ups (the assignee's own, due today) do not hold; the Purchase card is `GET /purchase/summary` (what waits to
 * be received, billed and paid); "Complete your data" is `GET /data-completeness` (what the company's records miss after an
 * import, and what that blocks).
 */
export type WebCardKey = 'my_reminders' | 'purchase' | 'data_completeness';
export const WEB_CARDS: ReadonlySet<WebCardKey> = new Set<WebCardKey>([
	'my_reminders',
	'purchase',
	'data_completeness'
]);

/** Go opens `GET /purchase/summary` to any purchase read. */
const PURCHASE_READS = [
	P.purchaseSuppliersRead,
	P.purchaseOrdersRead,
	P.purchaseBillsRead,
	P.purchasePaymentsRead,
	P.purchaseMaterialsRead,
	P.purchaseJobworkRead
];

/**
 * The web cards this caller's own read answers for: Go gates its widgets in the summary, and a web card's read is
 * gated by the route it calls, so the card is drawn only where that read is open (never an error card for a read the
 * caller may not make). The rep's reminders stand on the rep Home, the Home of a lead reader. "Complete your data" is
 * Go's `home.data_completeness.view`, which only full-scope roles hold (tenant.admin implies it).
 */
export function webCardsFor(caps: Caps): ReadonlySet<WebCardKey> {
	return new Set<WebCardKey>([
		'my_reminders',
		...(canAny(caps, PURCHASE_READS) ? (['purchase'] as const) : []),
		...(canAny(caps, [P.homeDataCompletenessView]) ? (['data_completeness'] as const) : [])
	]);
}

/** Any card a Home can draw: one of Go's widgets, or one the web reads itself. */
export type CardKey = WidgetKey | WebCardKey;

/** A card on the board: what it shows and which app's pebble heads it. */
export interface WidgetSlot {
	readonly key: CardKey;
	/** The app whose pebble heads the card. */
	readonly app: AppKey;
	/** One of the cards the first screen shows whole (`HomeBoard.first`; the card says so as `data-first-screen`). */
	readonly firstScreen?: boolean;
}

/**
 * A Home is a dashboard (owner ruling 2026-11-28, the Salesforce / HubSpot pattern): the world, then LANES of cards
 * at their natural height (a card never clips or scrolls inside). On the 12 columns the world takes the top left
 * half, lanes 0 and 1 run down beside it, lanes 2 and 3 run under it; with no world (or "Widgets only") the four
 * lanes stand side by side. Narrower, the lanes become columns of the 6-column grid, then one column, in this
 * order. A shorter screen scrolls the page.
 */
export interface HomeBoard {
	/** The world card, if the Home has one. */
	readonly world?: WidgetSlot;
	/** Up to four lanes, the most important first; within a lane, top to bottom. */
	readonly lanes: ReadonlyArray<readonly WidgetSlot[]>;
	/**
	 * The cards the first screen shows whole at every FIT_SCREENS size: the world and the role's most important
	 * cards (each on top of its lane). The e2e fit test pins them; the rest follow below.
	 */
	readonly first: readonly CardKey[];
}

const slot = (key: CardKey, app: AppKey): WidgetSlot => ({ key, app });

/**
 * Each Home, by importance (the reference's cards, ordered for the role's job; at 1920 x 945 every card of every
 * role but the owner's fits with no scroll at Go's caps, pinned by the e2e fit test; owner decision 2026-12-03: the
 * owner's board scrolls at FHD, its first screen being the world and the key cards whole):
 * - owner: Today (the five most urgent kinds, the rest in a sheet; the approval queues among them) with the approvals
 *   card, and the money (payments due), sales against the month's target and the month's orders, beside the campus;
 *   under it the Purchase card and the team, then the best sellers and the activity (the payments received) after
 *   the first screen ("Complete your data", what an import left out, under the Purchase card). Beside the world, Today 380 + approvals 218, payments 276 + target 156 + orders 155 (+ gaps of
 *   13); the two lanes under it hold what the first screen has no room for, so the owner's page scrolls at FHD.
 * - office (the dispatch desk, and the purchase and godown desks): Today and the Purchase card beside the control
 *   room, then the road; packing and stock alerts under it.
 * - rep: the next visit (the route's next stop: Go has no route geometry) and Today (the follow-ups to call, and a
 *   team lead's targets to set), the reminders, then the follow-ups and the target, then the orders and the team.
 * - accounts: what is owed (payments due by age, the cheque register), the overdue customers, then today and
 *   collections, then the invoices to raise and the supplier side (the Purchase card).
 */
export const HOME_BOARDS: Record<HomeKind, HomeBoard> = {
	owner: {
		world: slot('campus', 'home'),
		lanes: [
			[slot('today', 'home'), slot('workday', 'team'), slot('approvals', 'team')],
			[
				slot('payments_age', 'payments'),
				slot('sales_target', 'reports'),
				slot('orders_month', 'orders'),
				slot('pipeline', 'leads')
			],
			[
				slot('purchase', 'purchase'),
				slot('data_completeness', 'home'),
				slot('top_products', 'reports'),
				slot('leaderboard', 'reports')
			],
			[slot('team_performance', 'team'), slot('recent_activity', 'payments')]
		],
		first: ['campus', 'today', 'payments_age']
	},
	office: {
		world: slot('campus', 'home'),
		lanes: [
			[slot('today', 'home'), slot('purchase', 'purchase')],
			[slot('on_the_road', 'dispatch'), slot('workday', 'team')],
			[slot('packing_progress', 'stock')],
			[slot('stock_alerts', 'stock')]
		],
		first: ['campus', 'today', 'on_the_road']
	},
	rep: {
		lanes: [
			[slot('next_visit', 'leads'), slot('workday', 'team'), slot('today', 'home')],
			[slot('my_reminders', 'leads')],
			[slot('follow_ups', 'leads'), slot('target', 'reports')],
			[slot('my_orders', 'orders'), slot('team_performance', 'team')]
		],
		first: ['next_visit', 'my_reminders', 'follow_ups', 'my_orders']
	},
	accounts: {
		lanes: [
			[slot('payments_age', 'payments'), slot('cheques', 'payments')],
			[slot('payment_reminders', 'payments'), slot('workday', 'team')],
			[slot('today', 'home'), slot('collections', 'payments')],
			[slot('invoices_to_raise', 'orders'), slot('purchase', 'purchase')]
		],
		first: ['payments_age', 'payment_reminders', 'today', 'invoices_to_raise']
	}
};

/** The cards no default board holds (the owner's apart): a member adds one from Customize. */
const OPT_INS: ReadonlyArray<WidgetSlot> = [
	slot('team_follow_ups', 'team'),
	slot('hot_not_called', 'leads'),
	slot('team_activity', 'team'),
	slot('lead_load', 'leads'),
	slot('lead_pool', 'leads'),
	slot('pipeline', 'leads'),
	slot('leaderboard', 'reports')
];

/** The app that heads each card the web can draw in a lane (the world is not one). */
const APP_OF: ReadonlyMap<string, AppKey> = new Map(
	[...Object.values(HOME_BOARDS).flatMap((b) => b.lanes.flat()), ...OPT_INS].map((s) => [
		s.key,
		s.app
	])
);

export const MAX_LANES = 4;
export const MAX_LANE_CARDS = 12;

/** A member's lanes and hidden cards. Keys the web does not know are kept: Go stores them and another client may. */
export interface Arrangement {
	lanes: string[][];
	hidden: string[];
}

export const shortestLane = (lanes: readonly string[][]) =>
	lanes.reduce((best, lane, i) => (lane.length < lanes[best].length ? i : best), 0);

/**
 * The member's saved layout over the role's board: a card the board gained since they saved (or one hidden without a
 * place) still gets a lane, so it shows up and Customize has a row for it. No layout, or a reset one, is the board.
 */
export function arrangement(kind: HomeKind, layout?: HomeLayoutDto): Arrangement {
	const saved = layout && !layout.reset ? layout : undefined;
	const lanes = Array.from({ length: MAX_LANES }, (_, i) => [...(saved?.lanes[i] ?? [])]);
	const placed = () => new Set(lanes.flat());
	HOME_BOARDS[kind].lanes.forEach((lane, i) => {
		for (const { key } of lane) if (!placed().has(key)) lanes[i].push(key);
	});
	for (const key of saved?.hidden ?? []) {
		if (APP_OF.has(key) && !placed().has(key)) lanes[shortestLane(lanes)].push(key);
	}
	return { lanes, hidden: [...(saved?.hidden ?? [])] };
}

const isWebCard = (key: CardKey): key is WebCardKey => WEB_CARDS.has(key as WebCardKey);

/** The board as drawn: the world only in the world view, and only the cards that are there. */
export interface VisibleBoard {
	readonly world?: WidgetSlot;
	readonly lanes: ReadonlyArray<readonly WidgetSlot[]>;
}

/**
 * The cards to draw: those Go sent, and the web's own, on the Home's board. Go gates every widget by the caller's
 * permissions and leaves out what the caller may not see, so the web keeps no second copy of those gates (it would
 * drift): an absent key is not drawn, and nothing is rendered locked. A web card's own read answers for its gate
 * (the rep Home is the Home of a lead reader, `homeVariantOf`). A lane left empty keeps its place. The member's own
 * layout (`arrangement`) orders the lanes and hides cards; the world stays the board's.
 */
export function visibleBoard(
	kind: HomeKind,
	widgets: HomeWidgets,
	withWorld = true,
	webCards: ReadonlySet<WebCardKey> = WEB_CARDS,
	layout?: HomeLayoutDto
): VisibleBoard {
	const board = HOME_BOARDS[kind];
	const shown = (s: WidgetSlot) =>
		isWebCard(s.key) ? webCards.has(s.key) : widgets[s.key] !== undefined;
	const mark = (s: WidgetSlot): WidgetSlot =>
		board.first.includes(s.key) ? { ...s, firstScreen: true } : s;
	const world = withWorld && board.world && shown(board.world) ? mark(board.world) : undefined;
	return {
		...(world ? { world } : {}),
		lanes: lanesOf(kind, layout).map((lane) => lane.filter(shown).map(mark))
	};
}

function lanesOf(kind: HomeKind, layout: HomeLayoutDto | undefined): WidgetSlot[][] {
	const { lanes, hidden } = arrangement(kind, layout);
	const world = HOME_BOARDS[kind].world?.key;
	return lanes.map((lane) =>
		lane.flatMap((key) => {
			const app = APP_OF.get(key);
			return app && key !== world && !hidden.includes(key) ? [slot(key as CardKey, app)] : [];
		})
	);
}

/** Every card of a board in reading order: the world, then lane by lane. */
export function boardCards(board: VisibleBoard): WidgetSlot[] {
	return [...(board.world ? [board.world] : []), ...board.lanes.flat()];
}

/** What Go sent for a card: its widget, or nothing for a card the web reads itself. */
export function cardData(widgets: HomeWidgets, key: CardKey): HomeWidgets[WidgetKey] | undefined {
	return isWebCard(key) ? undefined : widgets[key];
}

/**
 * Only a Home whose board has a world offers the choice between the world and the widgets; for the others both
 * views would be the same cards. Read from the board, so the two cannot drift apart.
 */
export function hasWorld(kind: HomeKind): boolean {
	return HOME_BOARDS[kind].world !== undefined;
}
