import type { SourceTable, ValueMaps, ValueMatch, ValueSet } from './types.ts';

/** One distinct value of a column, as first spelled, and how many rows carry it. */
export interface SourceValue {
	value: string;
	count: number;
}

/**
 * The distinct values of one column (roles, areas…), each with how many rows carry it, for the person to map to what
 * the company has. Values are compared trimmed and case-insensitive; the first spelling seen names one.
 */
export function distinctValues(
	rows: readonly string[][],
	column: number,
	split?: RegExp
): SourceValue[] {
	const seen = new Map<string, SourceValue>();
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

/** The lookup a kind builds its rows with: `maps` read by `valueKey`; an empty target is no match. */
export function matchOf(maps: ValueMaps): ValueMatch {
	return (set, source) => maps[set]?.[valueKey(source)] || undefined;
}

/**
 * The distinct values of one value set in a file: the cells under its field's column (`columns[set.column]`), cut by
 * its `split`, without the values its `skip` leaves out. None when the field has no column.
 */
export function sourceValues(
	table: Pick<SourceTable, 'rows'> | undefined,
	columns: Readonly<Record<string, number | null>>,
	set: Pick<ValueSet, 'column' | 'split' | 'skip'>
): SourceValue[] {
	const column = columns[set.column];
	if (column == null || !table) return [];
	return distinctValues(table.rows, column, set.split).filter(({ value }) => !set.skip?.(value));
}

/**
 * The targets whose label is one of `values` (trimmed, case-insensitive), by the value's key: "area manager" in the
 * file pre-selects the company's "Area Manager". A label two targets share matches the first.
 */
export function matchByLabel(
	options: ReadonlyArray<{ value: string; label: string }>,
	values: ReadonlyArray<{ value: string }>
): Record<string, string> {
	const byLabel = new Map<string, string>();
	for (const option of options) {
		const key = valueKey(option.label);
		if (!byLabel.has(key)) byLabel.set(key, option.value);
	}
	const matched: Record<string, string> = {};
	for (const { value } of values) {
		const target = byLabel.get(valueKey(value));
		if (target) matched[valueKey(value)] = target;
	}
	return matched;
}
