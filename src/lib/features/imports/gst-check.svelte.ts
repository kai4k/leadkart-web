/**
 * Review's check of the GST % values an import sends against the company's active rates (the product form's own read):
 * read only while there is a filled GST % to check. Two outcomes stop or warn before anything is sent:
 *
 *   - the company's rates are still being set up (Go seeds a new company's rates a moment after it is made, and reads
 *     policy version 0 until then): every rate would read as missing, so nothing may be committed until they land;
 *   - a percent no active rate has (12% or 28%, which GST 2.0 removed, or one the company has not added): its medicines
 *     land incomplete (`gst_rate_not_active`), said, not stopped.
 *
 * While the rates are unread, or cannot be read (a caller who may not read them), nothing is said and nothing is held:
 * Go stays the judge. A factory (runes, no class): call it from a component's setup.
 */
import { activeGstRatesQuery, gstRatesSettingUp } from '#lib/features/company-settings/index.ts';
import { ratesBps, unratedPercents } from './gst-rates.ts';

export interface GstCheck {
	/** Go has not seeded the company's rates yet: Review holds its commit. */
	readonly settingUp: boolean;
	/** The percents the rows use that no active rate has, each once, as first written. */
	readonly unrated: readonly string[];
	/** A refresh (or the first read) is on its way. */
	readonly refreshing: boolean;
	/** Read the rates again (the person's "Refresh" while they are being set up). */
	refresh(): void;
}

export function createGstCheck(values: () => readonly string[]): GstCheck {
	const asked = () => values().length > 0;
	const rates = activeGstRatesQuery(asked);
	const list = $derived(asked() ? rates.data : undefined);
	const settingUp = $derived(list !== undefined && gstRatesSettingUp(list));
	const unrated = $derived(
		list && !settingUp ? unratedPercents(values(), ratesBps(list.items)) : []
	);

	return {
		get settingUp() {
			return settingUp;
		},
		get unrated() {
			return unrated;
		},
		get refreshing() {
			return rates.isFetching;
		},
		refresh() {
			void rates.refetch();
		}
	};
}
