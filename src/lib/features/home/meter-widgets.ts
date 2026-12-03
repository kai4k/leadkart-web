/**
 * The bar cards of Home as keyed config: ageing buckets, best sellers, the team against target, packing
 * progress. Each entry turns the data into a title, an optional headline number, the meters and a footer note. Pure.
 */
import { formatMoneyShort, formatPeriodLong, percentOf } from '#lib/utils/format.ts';
import type { Meter } from './meter.ts';
import type { HomeWidgets, WidgetKey } from './schemas.ts';
import type { CardKey } from './home-layout.ts';
import type { Tone, Translate } from './row-views.ts';

export interface MeterWidget {
	readonly title: string;
	readonly meta?: string;
	readonly headline?: { value: string; label: string; chip?: { tone: Tone; label: string } };
	readonly meters: readonly Meter[];
	readonly note?: string;
	/** True when the card has nothing to show: then `empty` is drawn in place of the bars. */
	readonly isEmpty: boolean;
	readonly empty: string;
}

export const METER_WIDGET_KEYS = [
	'payments_age',
	'top_products',
	'team_performance',
	'packing_progress',
	'sales_target',
	'target'
] as const satisfies readonly WidgetKey[];
type MeterWidgetKey = (typeof METER_WIDGET_KEYS)[number];

type Data<K extends MeterWidgetKey> = NonNullable<HomeWidgets[K]>;

/** "2026-11" as "November" (the one period name of every feature, `formatPeriodLong`). */
const monthName = formatPeriodLong;

/** A meter's "64%": what is sold of the target. */
const percentLabel = (sold: number, target: number) => `${percentOf(sold, Math.max(1, target))}%`;

/**
 * An ageing bucket (days past the due date): its locale key and its colour. Red means overdue and nothing else, so
 * "not due" is neutral and every past-due bucket is red, exactly the overdue set.
 */
const BUCKETS: Record<string, { key: string; tone: Tone }> = {
	not_due: { key: 'nd', tone: 'neutral' },
	'1-30': { key: 'b1', tone: 'danger' },
	'31-60': { key: 'b31', tone: 'danger' },
	'61-90': { key: 'b61', tone: 'danger' },
	'90+': { key: 'b90', tone: 'danger' }
};

/** A bar card is empty when it has no bar; packing (no bars by design) says so itself. */
type Built = Omit<MeterWidget, 'isEmpty'> & { readonly isEmpty?: boolean };
type Builders = { [K in MeterWidgetKey]: (data: Data<K>, t: Translate) => Built };

const METER_WIDGETS: Builders = {
	payments_age: (d, t) => {
		const max = Math.max(1, ...d.buckets.map((b) => b.paise));
		return {
			title: t('home.paymentsAge.title'),
			meta: t('home.paymentsAge.meta'),
			headline: {
				value: formatMoneyShort(d.to_collect_paise),
				label: t('home.paymentsAge.toCollect'),
				chip:
					d.overdue_paise > 0
						? {
								tone: 'danger',
								label: t('home.paymentsAge.overdue', { amount: formatMoneyShort(d.overdue_paise) })
							}
						: undefined
			},
			meters: d.buckets.map((b) => {
				const bucket = BUCKETS[b.id] ?? { key: 'nd', tone: 'neutral' as const };
				return {
					id: b.id,
					label: t('home.paymentsAge.bucket', { bucket: bucket.key }),
					valueLabel: formatMoneyShort(b.paise),
					value: b.paise,
					max,
					tone: bucket.tone
				};
			}),
			note:
				d.customers_over_30 > 0
					? t('home.paymentsAge.over30', { count: d.customers_over_30 })
					: undefined,
			empty: t('home.paymentsAge.empty')
		};
	},
	top_products: (d, t) => {
		const max = Math.max(1, ...d.items.map((i) => i.value_paise));
		return {
			title: t('home.topProducts.title'),
			meta: t('home.topProducts.meta', { month: monthName(d.period) }),
			meters: d.items.map((i) => ({
				id: i.id,
				label: i.label,
				valueLabel: formatMoneyShort(i.value_paise),
				value: i.value_paise,
				max
			})),
			empty: t('home.topProducts.empty')
		};
	},
	// A member's bar is measured against their target when one is set, else against the best seller of the month.
	team_performance: (d, t) => {
		const best = Math.max(1, ...d.items.map((i) => i.sold_paise));
		return {
			title: t('home.team.title'),
			meta: t('home.team.meta', { month: monthName(d.period) }),
			meters: d.items.map((i) => ({
				id: i.person_id,
				label: i.name,
				valueLabel:
					i.target_paise === undefined
						? formatMoneyShort(i.sold_paise)
						: `${formatMoneyShort(i.sold_paise)} of ${formatMoneyShort(i.target_paise)}`,
				value: i.sold_paise,
				max: i.target_paise !== undefined && i.target_paise > 0 ? i.target_paise : best,
				person: true
			})),
			empty: t('home.team.empty')
		};
	},
	// The owner's month against the sum of the targets in scope, and against last month at the same day.
	sales_target: (d, t) => {
		const base = {
			title: t('home.salesTarget.title'),
			meta: t('home.salesTarget.meta', { month: monthName(d.period), day: d.day, days: d.days })
		};
		const gap = d.sold_paise - d.previous_pace_paise;
		const pace = t('home.salesTarget.pace', {
			trend: gap > 0 ? 'ahead' : gap < 0 ? 'behind' : 'level',
			amount: formatMoneyShort(Math.abs(gap))
		});
		if (d.goal_paise === undefined) {
			return {
				...base,
				headline: { value: formatMoneyShort(d.sold_paise), label: t('home.salesTarget.sold') },
				meters: [],
				note: `${t('home.salesTarget.noGoal')} ${pace}`,
				isEmpty: false,
				empty: t('home.salesTarget.empty')
			};
		}
		return {
			...base,
			headline: { value: formatMoneyShort(d.sold_paise), label: t('home.salesTarget.sold') },
			meters: [
				{
					id: 'goal',
					label: t('home.salesTarget.goal', { goal: formatMoneyShort(d.goal_paise) }),
					valueLabel: percentLabel(d.sold_paise, d.goal_paise),
					value: d.sold_paise,
					max: Math.max(1, d.goal_paise)
				}
			],
			note: `${t('home.salesTarget.toGo', { amount: formatMoneyShort(Math.max(0, d.goal_paise - d.sold_paise)) })}. ${pace}`,
			isEmpty: false,
			empty: t('home.salesTarget.empty')
		};
	},
	// The rep's own month: what is sold of what is asked, and the pace the rest of the month has to hold.
	target: (d, t) => {
		const left = Math.max(0, d.target_paise - d.sold_paise);
		return {
			title: t('home.target.title'),
			meta: t('home.target.meta', { month: monthName(d.period) }),
			headline: { value: formatMoneyShort(d.sold_paise), label: t('home.target.sold') },
			meters: [
				{
					id: 'target',
					label: formatMoneyShort(d.target_paise),
					valueLabel: percentLabel(d.sold_paise, d.target_paise),
					value: d.sold_paise,
					max: Math.max(1, d.target_paise)
				}
			],
			note:
				left === 0
					? t('home.target.done')
					: t('home.target.toGo', {
							amount: formatMoneyShort(left),
							days: d.days_left,
							perDay: formatMoneyShort(d.days_left > 0 ? Math.ceil(left / d.days_left) : left)
						}),
			isEmpty: false,
			empty: t('home.target.empty')
		};
	},
	// An order is packed whole: Go sends the count and no per-order items, so the count is the card.
	packing_progress: (d, t) =>
		d.total === 0
			? {
					title: t('home.packing.title'),
					meta: t('home.packing.meta'),
					meters: [],
					isEmpty: true,
					empty: t('home.packing.empty')
				}
			: {
					title: t('home.packing.title'),
					meta: t('home.packing.meta'),
					headline: {
						value: t('home.packing.ratio', { packed: d.packed, total: d.total }),
						label: ''
					},
					meters: [],
					note: t('home.packing.note', { packed: d.packed, left: Math.max(0, d.total - d.packed) }),
					isEmpty: false,
					empty: t('home.packing.empty')
				}
};

/** The card for `key`, or null when `key` is not a bar card. */
export function meterWidgetOf(key: CardKey, data: unknown, t: Translate): MeterWidget | null {
	if (!(METER_WIDGET_KEYS as readonly string[]).includes(key)) return null;
	const build = METER_WIDGETS[key as MeterWidgetKey] as (d: unknown, t: Translate) => Built;
	const card = build(data, t);
	return { ...card, isEmpty: card.isEmpty ?? card.meters.length === 0 };
}
