/**
 * The company's GST rates as the settings section draws them, and the one rule a reader of the list needs besides:
 * whether Go has seeded the company's rates yet. Pure: no async, no DOM, no i18n calls.
 */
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

export interface GstRateRow {
	id: string;
	/** "18%" */
	percent: string;
	label: string;
	/** "Confirmed by Anita Rao on 22 Sept 2025" */
	confirmed: string;
	active: boolean;
	status: 'Active' | 'Inactive';
	/** What the row's switch does, as its button says it. */
	toggle: 'Deactivate' | 'Reactivate';
}

export function gstRateRow(rate: GstRate): GstRateRow {
	return {
		id: rate.id,
		percent: formatBps(rate.rate_bps),
		label: rate.label,
		confirmed: `Confirmed by ${rate.confirmed_by} on ${formatDate(rate.confirmed_on)}`,
		active: rate.active,
		status: rate.active ? 'Active' : 'Inactive',
		toggle: rate.active ? 'Deactivate' : 'Reactivate'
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
