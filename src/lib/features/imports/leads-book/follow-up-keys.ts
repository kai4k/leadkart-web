/**
 * A follow-up has no key in the workbook: the book makes one per row, `<Lead key>|<day>|<n>` where n is the row's order
 * among that lead's rows of that day, so the same file lands the same keys again (a replay is `already_there`). Pure.
 */

/** The day of a date as the sheet gives it: `YYYY-MM-DD` of `YYYY-MM-DD HH:MM` or a full timestamp; any other text as written. */
const dayOf = (date: string): string =>
	/^\d{4}-\d{2}-\d{2}(?=$|[ T])/.test(date) ? date.slice(0, 10) : date;

/** The source key of each of `rows`, in order. */
export function followUpSourceKeys(
	rows: readonly Readonly<{ lead_key?: string; date?: string }>[]
): string[] {
	const seen = new Map<string, number>();
	return rows.map((row) => {
		const stem = `${(row.lead_key ?? '').trim()}|${dayOf((row.date ?? '').trim())}`;
		const n = (seen.get(stem) ?? 0) + 1;
		seen.set(stem, n);
		return `${stem}|${n}`;
	});
}
