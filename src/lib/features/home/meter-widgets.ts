/**
 * The bar cards of Home as keyed config: ageing buckets, best sellers, the team against target, packing
 * progress. Each entry turns the data into a title, an optional headline number, the meters and a footer note. Pure.
 */
import { formatMoneyShort, formatMonthLong } from '#lib/utils/format.ts';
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
	'packing_progress'
] as const satisfies readonly WidgetKey[];
type MeterWidgetKey = (typeof METER_WIDGET_KEYS)[number];

type Data<K extends MeterWidgetKey> = NonNullable<HomeWidgets[K]>;

/** "2026-11" as "November". */
export function monthName(period: string): string {
	const [year, month] = period.split('-').map(Number);
	if (!year || !month) return period;
	return formatMonthLong(new Date(year, month - 1, 1));
}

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
	// Go stores no sales targets, so a member's bar is measured against the best seller of the month.
	team_performance: (d, t) => {
		const best = Math.max(1, ...d.items.map((i) => i.sold_paise));
		return {
			title: t('home.team.title'),
			meta: t('home.team.meta', { month: monthName(d.period) }),
			meters: d.items.map((i) => ({
				id: i.person_id,
				label: i.name,
				valueLabel: formatMoneyShort(i.sold_paise),
				value: i.sold_paise,
				max: best,
				person: true
			})),
			empty: t('home.team.empty')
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
