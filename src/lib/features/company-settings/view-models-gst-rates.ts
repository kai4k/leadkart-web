/**
 * The company's GST rates as the settings section draws them, and the one rule a reader of the list needs besides:
 * whether Go has seeded the company's rates yet. Pure: no async, no DOM, no i18n calls.
 */
import type { ActiveListRow } from '#lib/components/data/active-state.ts';
import { formatBps, formatDate } from '#lib/utils/format.ts';
import {
	GST_SLAB_VALUES,
	type GstRate,
	type GstRateBody,
	type GstRateForm,
	type GstRateList,
	type GstSlab
} from './schemas';

/**
 * The add form's choice of slab (GST 2.0, in force since 22 Sept 2025: the only rates Go takes): its basis points as
 * the select's value, its percent as the label.
 */
export const GST_SLAB_OPTIONS = GST_SLAB_VALUES.map((bps) => ({
	value: bps,
	label: formatBps(Number(bps))
}));

/** What the add form sends: the slab back to basis points (the schema let only a slab through), the rest as typed. */
export const gstRateBody = (form: GstRateForm): GstRateBody => ({
	...form,
	rate_bps: Number(form.rate_bps) as GstSlab
});

/** A rate as its row draws it (`ActiveListSection`): the percent leads, the name beside it only when it says more. */
export interface GstRateRow extends ActiveListRow {
	/** "18%" or "5% · Medicines 5%" */
	title: string;
	/** "Confirmed by Anita Rao on 22 Sept 2025" */
	sub: string;
	/** The rate's own name: what its switch and its confirmation call it. */
	name: string;
	/** "18%" */
	percent: string;
	label: string;
}

export function gstRateRow(rate: GstRate): GstRateRow {
	const percent = formatBps(rate.rate_bps);
	const label = rate.label.trim();
	// the seed names each rate "GST 18%": a name that only repeats the percent is not said twice
	const plain = label === percent || label === `GST ${percent}`;
	return {
		id: rate.id,
		title: plain ? percent : `${percent} · ${label}`,
		sub: `Confirmed by ${rate.confirmed_by} on ${formatDate(rate.confirmed_on)}`,
		active: rate.active,
		name: rate.label,
		percent,
		label: rate.label
	};
}

/** The list as Go orders it (by rate); the active rates first within a rate, so the rate in use leads. */
export function gstRateRows(rates: readonly GstRate[]): GstRateRow[] {
	return [...rates]
		.sort((a, b) => a.rate_bps - b.rate_bps || Number(b.active) - Number(a.active))
		.map(gstRateRow);
}

/**
 * Go seeds a new company's GST rates (the four slabs) a moment after the company is made. Until the seed lands the
 * list reads at policy version 0 and is empty: the company's rates are still being set up, not missing. Every rate
 * write moves the version, so a company that has ever had a rate never reads 0 again.
 */
export const gstRatesSettingUp = (list: Pick<GstRateList, 'policy_version' | 'items'>): boolean =>
	list.policy_version === 0 && list.items.length === 0;

/**
 * How long a reader keeps an answer: a "still being set up" one not at all (the next look, a focus or a remount, reads
 * again, so the seed shows as soon as it lands); any other as long as the reader keeps rates (`keepMs`).
 */
export const gstRatesStaleMs = (list: GstRateList | undefined, keepMs: number): number =>
	list !== undefined && gstRatesSettingUp(list) ? 0 : keepMs;

/**
 * What an empty list says: while Go seeds the rates, that they are being set up (the section holds Add rate, so a slab
 * added meanwhile does not race the seed); after, who adds one.
 */
export function gstRatesEmpty(
	list: Pick<GstRateList, 'policy_version' | 'items'>,
	manage: boolean
): { settingUp: boolean; title: string; description: string } {
	if (gstRatesSettingUp(list))
		return {
			settingUp: true,
			title: 'Your GST rates are being set up',
			description: 'LeadKart adds the GST 2.0 rates to a new company. Refresh in a moment.'
		};
	return {
		settingUp: false,
		title: 'No GST rate yet',
		description: manage
			? 'Add the rates your products are sold at.'
			: 'An administrator adds the rates your products are sold at.'
	};
}

/** The confirmation dialog of a switch: what it is called and what it says will happen. */
export function gstToggleCopy(row: Pick<GstRateRow, 'percent' | 'label' | 'active'>): {
	title: string;
	description: string;
	confirmLabel: string;
} {
	const name = `${row.label} (${row.percent})`;
	return row.active
		? {
				title: `Deactivate ${name}?`,
				description:
					'A product cannot be given this rate any more. Products and documents that already carry it keep it.',
				confirmLabel: 'Deactivate'
			}
		: {
				title: `Reactivate ${name}?`,
				description: 'Products can be given this rate again.',
				confirmLabel: 'Reactivate'
			};
}
