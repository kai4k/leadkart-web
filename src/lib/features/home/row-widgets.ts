/**
 * The list cards of Home as keyed config (OCP: a new list card is one entry, not a branch): for each widget key,
 * how its data becomes the title, the meta, the rows, the empty line and the footer. Pure; `t` is the translator the
 * caller passes.
 */
import type { AppLinks, HomeLinkKey } from './app-links.ts';
import type { DrillLink, HomeDrill } from './home-drill-links.ts';
import { leadStageLabel } from '#lib/utils/wire-labels.ts';
import {
	formatClock,
	formatDayMonth,
	formatMoneyShort,
	formatMoneyWhole,
	parseApiDate
} from '#lib/utils/format.ts';
import type { HomeWidgets, PurchaseSummaryDto, RowFlag, WidgetKey } from './schemas.ts';
import type { CardKey } from './home-layout.ts';
import { HOME_LIST_ROWS } from './list-rows.ts';
import {
	activityRow,
	approvalRow,
	flagChip,
	followUpRow,
	invoiceToRaiseRow,
	myOrderRow,
	reminderRow,
	roadRow,
	stockAlertRow,
	todayRow,
	type RowView,
	type Translate
} from './row-views.ts';

export interface RowWidget {
	readonly title: string;
	readonly meta?: string;
	readonly rows: readonly RowView[];
	readonly empty: string;
	readonly footer?: ViewAll;
	/** The whole list in a sheet, when the card shows only its top rows (Today): nothing is hidden. */
	readonly more?: MoreRows;
}

/** The sheet behind a card's "N more": the button's words, the sheet's title, every row of the list. */
interface MoreRows {
	readonly label: string;
	readonly title: string;
	readonly rows: readonly RowView[];
}

/**
 * A list card's "View all": the words drawn, the name a screen reader's link list reads (the words, then the card,
 * so the links of one Home are told apart), and where it leads.
 */
export interface ViewAllAction {
	readonly label: string;
	readonly name: string;
	/** Where it leads: an app's link, or the list behind the card's figure (`drill`). */
	readonly link?: HomeLinkKey;
	readonly drill?: HomeDrill;
	/** The page state the link opens the list with (never the address): the card's own set, narrowed the way the card is. */
	readonly state?: Partial<App.PageState>;
}

/** What a list card ends with: a quiet note on the left, "View all" into the owning app on the right. */
export interface ViewAll {
	readonly note?: string;
	readonly action?: ViewAllAction;
}

/** A footer as drawn: its link resolved to the address of an app the caller may open. */
export interface ShownFooter {
	readonly note?: string;
	readonly action?: {
		readonly label: string;
		readonly name: string;
		readonly href: string;
		readonly state?: Partial<App.PageState>;
	};
}

/**
 * The footer link of a list card: "View all" into the app that owns the list. The total is named only where Go sends
 * one (`count`, past a cap as "100+") AND the link opens that same set: the web never counts the rows it was given,
 * and never promises a number the click does not show.
 */
export function viewAll(
	t: Translate,
	to: HomeLinkKey | HomeDrill,
	card: string,
	total?: { count: number; capped?: boolean },
	state?: Partial<App.PageState>
): ViewAllAction {
	const label = total
		? t('home.viewAllCount', { count: total.count, capped: String(total.capped === true) })
		: t('home.viewAll');
	return {
		label,
		name: t('home.viewAllName', { label, card }),
		...(typeof to === 'string' ? { link: to } : { drill: to }),
		...(state ? { state } : {})
	};
}

/**
 * The one place a card's footer is gated: the link only into an app the caller may open, and no footer at all when
 * neither a note nor a link is left (a card never ends with an empty bar).
 */
export function shownFooter(
	footer: ViewAll | undefined,
	links: AppLinks,
	drillOf: (drill: HomeDrill | undefined) => DrillLink | undefined = () => undefined
): ShownFooter | undefined {
	if (!footer) return undefined;
	const wanted = footer.action;
	const to = wanted?.link
		? { href: links[wanted.link], state: wanted.state }
		: drillOf(wanted?.drill);
	const action =
		wanted && to?.href
			? {
					label: wanted.label,
					name: wanted.name,
					href: to.href,
					...(to.state ? { state: to.state } : {})
				}
			: undefined;
	return footer.note || action ? { note: footer.note, action } : undefined;
}

/** The list of the Payments app each cheque counter of Home counts. */
const CHEQUE_LIST_LINK = {
	to_deposit: 'chequesToDeposit',
	post_dated_7d: 'chequesPostDated',
	in_clearing: 'chequesInClearing',
	bounced_open: 'chequesBounced'
} as const satisfies Record<string, HomeLinkKey>;

/** The widget keys that are plain lists. */
export const ROW_WIDGET_KEYS = [
	'today',
	'approvals',
	'stock_alerts',
	'follow_ups',
	'my_orders',
	'invoices_to_raise',
	'payment_reminders',
	'cheques',
	'on_the_road',
	'recent_activity',
	'team_follow_ups',
	'hot_not_called',
	'team_activity',
	'leaderboard'
] as const satisfies readonly WidgetKey[];
type RowWidgetKey = (typeof ROW_WIDGET_KEYS)[number];

type Data<K extends RowWidgetKey> = NonNullable<HomeWidgets[K]>;

const compact = <T>(list: ReadonlyArray<T | undefined>): T[] => list.filter((x) => x !== undefined);

/** "yesterday, 18:05" / "today, 09:10" / "23 Nov, 18:05": when the oldest thing arrived. */
function sinceLabel(at: string | undefined, now: Date, t: Translate): string | undefined {
	const date = parseApiDate(at);
	if (!date) return undefined;
	const days = Math.round(
		(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
			new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) /
			86_400_000
	);
	const clock = formatClock(at);
	if (days <= 0) return t('home.since.today', { time: clock });
	if (days === 1) return t('home.since.yesterday', { time: clock });
	return t('home.since.earlier', {
		date: formatDayMonth(date),
		time: clock
	});
}

type Builders = { [K in RowWidgetKey]: (data: Data<K>, t: Translate, now: Date) => RowWidget };

/**
 * How many kinds the Today card shows. Go sends one row per kind with something to do, most urgent first (BFF 5j:
 * overdue, at risk, money, the rest) and caps none: the owner's Home has up to seventeen kinds, more than a card beside
 * the world holds. The card shows the first five; "N more to do" opens the whole list in a sheet (`more`), so nothing
 * is hidden. Five: the owner's Today and its approvals card stand in one lane beside the world, and five rows and the
 * button are what that lane holds on the first screen.
 */
export const TODAY_ROWS = 5;

const ROW_WIDGETS: Builders = {
	today: (d, t) => {
		const rows = compact(d.items.map((r) => todayRow(r, t)));
		const more = rows.length - TODAY_ROWS;
		return {
			title: t('home.today.title'),
			meta: t('home.today.meta', { count: d.count }),
			rows: rows.slice(0, TODAY_ROWS),
			empty: t('home.today.empty'),
			...(more > 0
				? {
						more: {
							label: t('home.today.more', { n: more }),
							title: t('home.today.sheetTitle'),
							rows
						}
					}
				: {})
		};
	},
	approvals: (d, t, now) => ({
		title: t('home.approvals.title'),
		// Go counts the queue up to 100: past that `count` is a floor and `count_capped` says so ("100+")
		meta: t('home.approvals.meta', { count: d.count, capped: String(d.count_capped === true) }),
		rows: d.items.map((i) => approvalRow(i, t)),
		// never "nothing is waiting" under a count that says something is (the count and the rows come from one rule in Go,
		// but a count past the rows Go sent must not read as an empty queue)
		empty: d.count > 0 ? '' : t('home.approvals.empty'),
		footer: {
			note: d.oldest_at
				? t('home.approvals.oldest', { when: sinceLabel(d.oldest_at, now, t) ?? '' })
				: undefined,
			// the queue the link opens is the set Go counts
			action: viewAll(t, 'approvals', t('home.approvals.title'), {
				count: d.count,
				capped: d.count_capped
			})
		}
	}),
	stock_alerts: (d, t) => ({
		title: t('home.stock.title'),
		meta: t('home.stock.meta'),
		rows: compact(d.items.map((r) => stockAlertRow(r, t))),
		empty: t('home.stock.empty'),
		footer: { action: viewAll(t, 'stock', t('home.stock.title')) }
	}),
	follow_ups: (d, t) => ({
		title: t('home.followUps.title'),
		meta: t('home.followUps.meta', { count: d.count }),
		rows: d.items.map((i) => followUpRow(i, t)),
		empty: t('home.followUps.empty'),
		// Go counts the reminders due today; the Leads app lists leads: no number the click does not open
		footer: { action: viewAll(t, 'leads', t('home.followUps.title')) }
	}),
	my_orders: (d, t) => ({
		title: t('home.myOrders.title'),
		meta: t('home.myOrders.meta'),
		rows: d.items.map((i) => myOrderRow(i, t)),
		empty: t('home.myOrders.empty'),
		footer: { action: viewAll(t, 'orders', t('home.myOrders.title')) }
	}),
	invoices_to_raise: (d, t) => ({
		title: t('home.invoices.title'),
		meta: t('home.invoices.meta', { count: d.count }),
		rows: d.items.map((i) => invoiceToRaiseRow(i, t)),
		empty: t('home.invoices.empty'),
		// Go counts the packed orders; the link opens the orders list filtered to packed: the same set
		footer: {
			action: viewAll(t, 'invoicesToRaise', t('home.invoices.title'), { count: d.count })
		}
	}),
	payment_reminders: (d, t) => ({
		title: t('home.reminders.title'),
		meta: t('home.reminders.meta', { count: d.count }),
		rows: d.items.map((i) => reminderRow(i, t)),
		empty: t('home.reminders.empty'),
		// the Due list filtered to the overdue invoices: the invoices a reminder is for
		footer: { action: viewAll(t, 'overdueInvoices', t('home.reminders.title')) }
	}),
	// The cheque register in four counters; a counter at zero is not a row. A count is neutral: nothing here is red.
	cheques: (d, t) => ({
		title: t('home.cheques.title'),
		meta: t('home.cheques.meta'),
		rows: (['to_deposit', 'post_dated_7d', 'in_clearing', 'bounced_open'] as const)
			.filter((k) => d[k].count > 0)
			.map((k) => ({
				id: k,
				app: 'payments' as const,
				// each counter opens the list it counts
				to: CHEQUE_LIST_LINK[k],
				title: t('home.cheques.row.title', { kind: k, n: d[k].count }),
				sub: t('home.cheques.row.sub', { amount: formatMoneyWhole(d[k].paise) })
			})),
		empty: t('home.cheques.empty'),
		footer: { action: viewAll(t, 'payments', t('home.cheques.title')) }
	}),
	on_the_road: (d, t) => ({
		title: t('home.onTheRoad.title'),
		meta: t('home.onTheRoad.meta'),
		rows: d.items.map((i) => roadRow(i, t)),
		empty: t('home.onTheRoad.empty'),
		footer: { action: viewAll(t, 'dispatch', t('home.onTheRoad.title')) }
	}),
	recent_activity: (d, t) => ({
		title: t('home.activity.title'),
		meta: t('home.activity.meta'),
		rows: compact(d.items.map((i) => activityRow(i, t))),
		empty: t('home.activity.empty'),
		footer: { action: viewAll(t, 'payments', t('home.activity.title')) }
	}),
	// The four opt-in lists a manager adds (Customize): each figure opens the list behind it.
	team_follow_ups: (d, t) => ({
		title: t('home.teamFollowUps.title'),
		meta: t('home.teamFollowUps.meta', { count: d.total ?? 0 }),
		rows: (d.members ?? []).map((m) => ({
			id: m.person_id ?? '',
			person: m.name ?? '',
			title: m.name ?? '',
			amount: String(m.count ?? 0),
			drill: m.drill
		})),
		empty: t('home.teamFollowUps.empty'),
		footer: d.drill ? { action: viewAll(t, d.drill, t('home.teamFollowUps.title')) } : undefined
	}),
	hot_not_called: (d, t) => ({
		title: t('home.hotNotCalled.title'),
		meta: t('home.hotNotCalled.meta', { count: d.count ?? 0 }),
		rows: (d.items ?? []).map((l) => ({
			id: l.id ?? '',
			app: 'leads' as const,
			title: l.name ?? '',
			sub: [l.city, l.stage && leadStageLabel(l.stage)].filter(Boolean).join(' · '),
			path: l.id
		})),
		empty: t('home.hotNotCalled.empty'),
		footer: d.drill
			? { action: viewAll(t, d.drill, t('home.hotNotCalled.title'), { count: d.count ?? 0 }) }
			: undefined
	}),
	team_activity: (d, t) => ({
		title: t('home.teamActivity.title'),
		meta: t('home.teamActivity.meta'),
		rows: (d.members ?? []).map((m) => ({
			id: m.person_id ?? '',
			person: m.name ?? '',
			title: m.name ?? '',
			sub: t('home.teamActivity.row', { calls: m.calls ?? 0, connected: m.connected ?? 0 }),
			drill: m.drill
		})),
		empty: t('home.teamActivity.empty'),
		footer: d.drill ? { action: viewAll(t, d.drill, t('home.teamActivity.title')) } : undefined
	}),
	// The web has no leaderboard report yet, so the card opens nothing.
	leaderboard: (d, t) => ({
		title: t('home.leaderboard.title'),
		meta: d.me?.rank ? t('home.leaderboard.me', { rank: d.me.rank, of: d.of ?? 0 }) : undefined,
		rows: (d.entries ?? []).map((e) => ({
			id: e.person_id ?? String(e.rank),
			person: e.name ?? '',
			title: e.name ?? '',
			sub: t('home.leaderboard.rank', { rank: e.rank ?? 0 }),
			amount: formatMoneyShort(e.value_paise ?? 0)
		})),
		empty: t('home.leaderboard.empty')
	})
};

/**
 * The Purchase counters, the most urgent first, and the section each opens. A late order is at risk (red); a held bill
 * and a material under its reorder level need attention (amber); the rest are counts (neutral).
 */
const PURCHASE_COUNTERS = [
	{ key: 'orders_late', to: 'purchaseOrders', flag: 'late' },
	{ key: 'bills_held', to: 'purchaseBills', flag: 'held' },
	{ key: 'orders_due_today', to: 'purchaseOrders' },
	{ key: 'receipts_to_bill', to: 'purchaseReceipts' },
	{ key: 'materials_below_reorder', to: 'purchaseMaterials', flag: 'low' }
] as const satisfies ReadonlyArray<{
	key: keyof PurchaseSummaryDto;
	to: HomeLinkKey;
	flag?: RowFlag;
}>;

/**
 * Home's Purchase card (`GET /purchase/summary`, read by the card itself: it is not in Go's Home summary): the first
 * `HOME_LIST_ROWS` counters that are not zero, each opening its section, and "View all" into the app. A section the
 * caller may not read is absent from Go's answer, so it is never a row.
 */
export function purchaseWidget(d: PurchaseSummaryDto, t: Translate): RowWidget {
	const rows = PURCHASE_COUNTERS.filter((c) => (d[c.key] ?? 0) > 0)
		.slice(0, HOME_LIST_ROWS)
		.map((c): RowView => ({
			id: c.key,
			app: 'purchase',
			to: c.to,
			title: t('home.purchase.row', { kind: c.key, n: d[c.key] ?? 0 }),
			chip: 'flag' in c ? flagChip(c.flag, undefined, t) : undefined
		}));
	return {
		title: t('home.purchase.title'),
		meta: t('home.purchase.meta'),
		rows,
		empty: t('home.purchase.empty'),
		footer: { action: viewAll(t, 'purchase', t('home.purchase.title')) }
	};
}

/** The card for `key`, or null when `key` is not a list card. */
export function rowWidgetOf(
	key: CardKey,
	data: unknown,
	t: Translate,
	now: Date = new Date()
): RowWidget | null {
	if (!(ROW_WIDGET_KEYS as readonly string[]).includes(key)) return null;
	const build = ROW_WIDGETS[key as RowWidgetKey] as (
		d: unknown,
		t: Translate,
		n: Date
	) => RowWidget;
	return build(data, t, now);
}
