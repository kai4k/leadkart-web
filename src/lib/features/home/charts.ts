/**
 * Geometry of the small chart on Home (collections by day), as a pure function: the numbers in, bar heights out. A
 * chart always carries its values in words beside it (the caller prints them), so the drawing is a picture of numbers
 * that are already readable.
 */

/** Bar heights (0..1) of a day series, relative to the tallest day (an all-zero week stays flat). */
export function barHeights(paise: readonly number[]): number[] {
	const max = Math.max(0, ...paise);
	return paise.map((p) => (max > 0 ? p / max : 0));
}
