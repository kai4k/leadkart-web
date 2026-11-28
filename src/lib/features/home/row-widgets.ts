/**
 * The list cards of Home as keyed config (OCP: a new list card is one entry, not a branch): for each widget key,
 * how its data becomes the title, the meta, the rows, the empty line and the footer. Pure; `t` is the translator the
 * caller passes.
 */
import type { HomeLinkKey } from './app-links.ts';
import { formatClock, formatDayMonth, parseApiDate } from '#lib/utils/format.ts';
import type { HomeWidgets, WidgetKey } from './schemas.ts';
import type { CardKey } from './home-layout.ts';
import {
	activityRow,
	approvalRow,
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
	readonly footer?: {
		readonly note?: string;
		readonly action?: { label: string; link: HomeLinkKey };
	};
}

/**
 * The footer link of a list card: "View all" into the app that owns the list, with the total only where Go sends one
 * (`count`, past a cap as "100+"): the web never counts the rows it was given.
 */
export function viewAll(
	t: Translate,
	link: HomeLinkKey,
	total?: { count: number; capped?: boolean }
): { label: string; link: HomeLinkKey } {
	return {
		label: total
			? t('home.viewAllCount', { count: total.count, capped: String(total.capped === true) })
			: t('home.viewAll'),
		link
	};
}

/** The widget keys that are plain lists. */
export const ROW_WIDGET_KEYS = [
	'today',
	'approvals',
	'stock_alerts',
	'follow_ups',
	'my_orders',
	'invoices_to_raise',
	'payment_reminders',
	'on_the_road',
	'recent_activity'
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

const ROW_WIDGETS: Builders = {
	today: (d, t) => ({
		title: t('home.today.title'),
		meta: t('home.today.meta', { count: d.count }),
		rows: compact(d.items.map((r) => todayRow(r, t))),
		empty: t('home.today.empty')
	}),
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
			action: viewAll(t, 'approvals', { count: d.count, capped: d.count_capped })
		}
	}),
	stock_alerts: (d, t) => ({
		title: t('home.stock.title'),
		meta: t('home.stock.meta'),
		rows: compact(d.items.map((r) => stockAlertRow(r, t))),
		empty: t('home.stock.empty'),
		footer: { action: viewAll(t, 'stock') }
	}),
	follow_ups: (d, t) => ({
		title: t('home.followUps.title'),
		meta: t('home.followUps.meta', { count: d.count }),
		rows: d.items.map((i) => followUpRow(i, t)),
		empty: t('home.followUps.empty'),
		footer: { action: viewAll(t, 'leads', { count: d.count }) }
	}),
	my_orders: (d, t) => ({
		title: t('home.myOrders.title'),
		meta: t('home.myOrders.meta'),
		rows: d.items.map((i) => myOrderRow(i, t)),
		empty: t('home.myOrders.empty'),
		footer: { action: viewAll(t, 'orders') }
	}),
	invoices_to_raise: (d, t) => ({
		title: t('home.invoices.title'),
		meta: t('home.invoices.meta', { count: d.count }),
		rows: d.items.map((i) => invoiceToRaiseRow(i, t)),
		empty: t('home.invoices.empty'),
		footer: { action: viewAll(t, 'orders', { count: d.count }) }
	}),
	payment_reminders: (d, t) => ({
		title: t('home.reminders.title'),
		meta: t('home.reminders.meta', { count: d.count }),
		rows: d.items.map((i) => reminderRow(i, t)),
		empty: t('home.reminders.empty'),
		footer: { action: viewAll(t, 'payments', { count: d.count }) }
	}),
	on_the_road: (d, t) => ({
		title: t('home.onTheRoad.title'),
		meta: t('home.onTheRoad.meta'),
		rows: d.items.map((i) => roadRow(i, t)),
		empty: t('home.onTheRoad.empty'),
		footer: { action: viewAll(t, 'dispatch') }
	}),
	recent_activity: (d, t) => ({
		title: t('home.activity.title'),
		meta: t('home.activity.meta'),
		rows: compact(d.items.map((i) => activityRow(i, t))),
		empty: t('home.activity.empty'),
		footer: { action: viewAll(t, 'payments') }
	})
};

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
