/**
 * The GST slabs Go takes (GST 2.0): 0, 5, 18 and 40 percent, as basis points. A rate is never typed: a field that
 * names one offers these four, and Go refuses any other (`not_a_gst_slab`).
 */
export const GST_SLABS_BPS = [0, 500, 1800, 4000] as const;
export type GstSlabBps = (typeof GST_SLABS_BPS)[number];

/** A select's options: the value is the basis points as text (a select holds text), the label the percent. */
export const GST_SLAB_OPTIONS: ReadonlyArray<{ value: string; label: string }> = GST_SLABS_BPS.map(
	(bps) => ({ value: String(bps), label: `${bps / 100}%` })
);

/** The slab a select's text names, or `undefined` when it names none. */
export function slabFromText(text: string): GstSlabBps | undefined {
	return GST_SLABS_BPS.find((bps) => String(bps) === text);
}
