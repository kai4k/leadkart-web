/**
 * The register layout of a list (W3 lists spec §5, the accounts lists): columns of one row per record, sorted by Go
 * (a header click picks the column's offered sort, `sort=key:dir`), with the totals of the rows shown. Pure: the
 * column contract a `ListConfig.register` declares, the sort a header click asks for, and the shown rows' totals.
 */
import type { ListSortOption, ListSortSpec } from '#lib/hooks/use-list-sort.svelte.ts';

export interface RegisterColumn<T> {
	id: string;
	header: string;
	/** the cell's value; a `money` column's is integer paise */
	cell: (row: T) => string | number;
	align?: 'start' | 'end';
	/** paise, shown as rupees (`formatMoney`) */
	money?: boolean;
	/** the sort this column's header asks Go for (one of the list's offered `ListSortOption` values) */
	sortValue?: ListSortOption['value'];
	/** a total of the shown rows in the footer (numbers only) */
	total?: boolean;
	defaultHidden?: boolean;
}

const keyOf = (value: string) => value.slice(0, value.lastIndexOf(':'));
const offered = (spec: ListSortSpec, value: string) => spec.options.some((o) => o.value === value);

/** The column's sort, when the list offers it now (a view may offer fewer); else the column is not sortable. */
export function registerSortOf<T>(column: RegisterColumn<T>, spec: ListSortSpec): string | null {
	return column.sortValue && offered(spec, column.sortValue) ? column.sortValue : null;
}

/**
 * The sort a header click asks for: another column's offered sort, or on the column the list is sorted by its pair
 * (`asc` ↔ `desc`) when that is offered too (else the order stays). `null`: the column is not sortable.
 */
export function nextRegisterSort<T>(
	column: RegisterColumn<T>,
	current: string,
	spec: ListSortSpec
): string | null {
	const own = registerSortOf(column, spec);
	if (own === null) return null;
	const key = keyOf(own);
	if (keyOf(current) !== key) return own;
	const pair = `${key}:${current.endsWith(':asc') ? 'desc' : 'asc'}`;
	return offered(spec, pair) ? pair : current;
}

/** The sum of each `total` column over the rows shown (a non-number cell adds nothing). */
export function registerTotals<T>(
	columns: readonly RegisterColumn<T>[],
	rows: readonly T[]
): Record<string, number> {
	const totals: Record<string, number> = {};
	for (const column of columns) {
		if (!column.total) continue;
		totals[column.id] = rows.reduce((sum, row) => {
			const v = column.cell(row);
			return typeof v === 'number' ? sum + v : sum;
		}, 0);
	}
	return totals;
}
