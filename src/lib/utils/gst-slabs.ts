/**
 * The GST slabs Go takes (GST 2.0): 0, 5, 18 and 40 percent, as basis points. A rate is never typed: a field that
 * names one offers these four, and Go refuses any other (`not_a_gst_slab`).
 */
export const GST_SLABS_BPS = [0, 500, 1800, 4000] as const;
export type GstSlabBps = (typeof GST_SLABS_BPS)[number];

/** The slabs before GST 2.0 (22 September 2025): a return against an old bill keeps the rate that bill charged. */
const OLD_GST_SLABS_BPS = [0, 500, 1200, 1800, 2800] as const;
const GST_2_FROM = '2025-09-22';

type SlabOption = { value: string; label: string };
const options = (slabs: ReadonlyArray<number>): ReadonlyArray<SlabOption> =>
	slabs.map((bps) => ({ value: String(bps), label: `${bps / 100}%` }));

/** A select's options: the value is the basis points as text (a select holds text), the label the percent. */
export const GST_SLAB_OPTIONS = options(GST_SLABS_BPS);

/** The options a bill dated `billDate` (YYYY-MM-DD) could have charged. */
export const billSlabOptions = (billDate: string): ReadonlyArray<SlabOption> =>
	billDate < GST_2_FROM ? options(OLD_GST_SLABS_BPS) : GST_SLAB_OPTIONS;

/** The rate a select's text names among the current and the old slabs, or `undefined` when it names none. */
export function billSlabFromText(
	text: string
): GstSlabBps | (typeof OLD_GST_SLABS_BPS)[number] | undefined {
	return [...OLD_GST_SLABS_BPS, ...GST_SLABS_BPS].find((bps) => String(bps) === text);
}

/** The slab a select's text names, or `undefined` when it names none. */
export function slabFromText(text: string): GstSlabBps | undefined {
	return GST_SLABS_BPS.find((bps) => String(bps) === text);
}
