/** Bar heights (0..1) of a series, relative to the tallest value; nothing or less than nothing stays flat. */
export function barHeights(values: readonly number[]): number[] {
	const max = Math.max(0, ...values);
	return values.map((v) => (max > 0 ? Math.max(v, 0) / max : 0));
}
