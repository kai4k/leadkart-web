/**
 * The GST % values an import's medicines use that the company has no active rate for. Go reads a row's GST % as it
 * reads rupees (`bulkimport.ParseRupees`: digits, up to two decimals, so a percent is basis points) and takes the
 * company's active rate of exactly that size; a rate it has not (12% or 28%, which GST 2.0 removed, or one the company
 * has not added) lands the medicine incomplete (`gst_rate_not_active`). Review names them before anything is sent. A
 * value Go cannot read as a rate is its `invalid` note, not a missing rate. Pure.
 */

/** Go's name of a medicine's GST rate: the field a sheet's GST % column carries (`cellOf`). */
export const GST_FIELD = 'gst_rate';

const PERCENT = /^(\d+)(?:\.(\d{1,2}))?$/;

/** A GST % as Go reads it, in basis points; none when Go would not read it as one. */
export function gstBps(value: string): number | undefined {
	const m = PERCENT.exec(value.trim());
	if (!m) return undefined;
	return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

/** The GST % values of `values` no active rate has (`active`, in basis points), each rate once, as first written. */
export function unratedPercents(
	values: Iterable<string | undefined>,
	active: ReadonlySet<number>
): string[] {
	const seen = new Map<number, string>();
	for (const value of values) {
		const text = (value ?? '').trim();
		const bps = gstBps(text);
		if (bps !== undefined && !active.has(bps) && !seen.has(bps)) seen.set(bps, text);
	}
	return [...seen.values()];
}

const and = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

/** What the warning says: the percentages, and what becomes of their medicines. */
export const unratedText = (percents: readonly string[]): string =>
	`GST ${and.format(percents.map((p) => `${p}%`))}: no active rate, so these medicines land incomplete.`;

/** The rates of `rates`, in basis points: what `unratedPercents` checks a percent against. */
export const ratesBps = (rates: readonly { rate_bps: number }[]): ReadonlySet<number> =>
	new Set(rates.map((rate) => rate.rate_bps));
