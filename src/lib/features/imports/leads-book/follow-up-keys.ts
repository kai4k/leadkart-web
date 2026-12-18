/**
 * A follow-up has no key in the workbook: the book makes one per row, `<Lead key>|<when>|<n>`, where `when` is the
 * call's `YYYY-MM-DD HH:MM` (or `YYYY-MM-DD` when the sheet gives no time) and n counts only the calls of that lead at
 * the same minute. A call added, moved or sorted elsewhere in the file leaves the key of every other call as it was, so
 * importing the edited file again lands only the new one (the rest are `already_there`). Pure.
 */

/** The call's moment as its key reads it: `YYYY-MM-DD HH:MM` of `YYYY-MM-DD HH:MM[:SS]` or an ISO timestamp, `YYYY-MM-DD` of a day alone; any other text as written. */
const whenOf = (date: string): string => {
	const m =
		/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/.exec(
			date
		);
	return m ? [m[1], m[2]].filter(Boolean).join(' ') : date;
};

/** The source key of each of `rows`, in order. */
export function followUpSourceKeys(
	rows: readonly Readonly<{ lead_key?: string; date?: string }>[]
): string[] {
	const seen = new Map<string, number>();
	return rows.map((row) => {
		const stem = `${(row.lead_key ?? '').trim()}|${whenOf((row.date ?? '').trim())}`;
		const n = (seen.get(stem) ?? 0) + 1;
		seen.set(stem, n);
		return `${stem}|${n}`;
	});
}
