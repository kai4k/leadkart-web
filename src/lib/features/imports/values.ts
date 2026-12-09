/**
 * The distinct values of one column (roles, areas…), each with how many rows carry it, for the person to map to what
 * the company has. Values are compared trimmed and case-insensitive; the first spelling seen names one.
 */
export function distinctValues(
	rows: readonly string[][],
	column: number,
	split?: RegExp
): Array<{ value: string; count: number }> {
	const seen = new Map<string, { value: string; count: number }>();
	for (const row of rows) {
		const cell = row[column] ?? '';
		for (const part of split ? cell.split(split) : [cell]) {
			const value = part.trim();
			if (!value) continue;
			const key = valueKey(value);
			const entry = seen.get(key);
			if (entry) entry.count++;
			else seen.set(key, { value, count: 1 });
		}
	}
	return [...seen.values()].sort(
		(a, b) => b.count - a.count || a.value.localeCompare(b.value, 'en')
	);
}

/** How a source value is matched (and a `ValueMaps` entry keyed): trimmed, lower case. */
export function valueKey(value: string): string {
	return value.trim().toLowerCase();
}
