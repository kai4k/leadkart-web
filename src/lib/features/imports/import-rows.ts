/**
 * The rows of an import as plain data: built from the file under the chosen columns (with the person's edits on top),
 * the kind's local checks applied, and the row sets the checker and the runner work from. Pure; the draft holds the
 * state.
 */
import type { DraftRow, ImportKind, RowVerdict, SourceTable, ValueMaps } from './types.ts';
import { matchOf } from './import-distinct-values.ts';

const UNCHECKED: RowVerdict = { state: 'unchecked' };

/** A commit answered the row: it landed (a record, or a key already there) or is held in the Import inbox. Final. */
export const isLanded = (verdict: RowVerdict): boolean =>
	verdict.state === 'created' || verdict.state === 'held';

/** The person's edits, by row index, then field. */
export type RowEdits = Readonly<Record<number, Readonly<Record<string, string>>>>;

/** Each field's text for a source row: the cell under its column (empty without one), then the person's edit. */
export function valuesOf<Row>(
	kind: ImportKind<Row>,
	columns: Readonly<Record<string, number | null>>,
	source: readonly string[],
	edits: Readonly<Record<string, string>> | undefined
): Record<string, string> {
	const values: Record<string, string> = {};
	for (const field of kind.fields) {
		const column = columns[field.key];
		values[field.key] = column == null ? '' : (source[column] ?? '');
	}
	return { ...values, ...edits };
}

/** Every row of `table`, unchecked; `excluded` keeps the rows the person left out. */
export function buildRows<Row>(
	kind: ImportKind<Row>,
	table: SourceTable,
	columns: Readonly<Record<string, number | null>>,
	maps: ValueMaps,
	edits: RowEdits,
	excluded: (index: number) => boolean
): DraftRow<Row>[] {
	const match = matchOf(maps, kind.valueSets);
	return table.rows.map((source, index) => {
		const values = valuesOf(kind, columns, source, edits[index]);
		return {
			index,
			source,
			values,
			row: kind.toRow(values, match),
			verdict: UNCHECKED,
			excluded: excluded(index)
		};
	});
}

/**
 * The kind's local checks over the rows not left out: a flagged row needs a fix; a row flagged before (`wasFlagged`)
 * and not now waits for a recheck. Landed rows never change.
 */
export function applyLocalChecks<Row>(
	kind: ImportKind<Row>,
	rows: readonly DraftRow<Row>[],
	wasFlagged: ReadonlySet<number>
): { rows: DraftRow<Row>[]; flagged: ReadonlySet<number> } {
	const found = kind.localChecks(rows.filter((row) => !row.excluded));
	return {
		flagged: new Set(found.keys()),
		rows: rows.map((row) => {
			if (isLanded(row.verdict)) return row;
			const errors = found.get(row.index);
			if (errors) return { ...row, verdict: { state: 'fix', errors } };
			return wasFlagged.has(row.index) ? { ...row, verdict: UNCHECKED } : row;
		})
	};
}

/** The rows a commit landed: sent before any request still to come. */
export function landedIndices<Row>(rows: readonly DraftRow<Row>[]): Set<number> {
	return new Set(rows.filter((row) => isLanded(row.verdict)).map((row) => row.index));
}

/** What a recheck of `asked` sends: the kind's recheck set of each, and every row still unchecked, in file order. */
export function recheckIndices<Row>(
	kind: ImportKind<Row>,
	rows: readonly DraftRow<Row>[],
	asked: readonly number[]
): number[] {
	const indices = new Set<number>();
	for (const index of asked) for (const i of kind.recheckSet(index, rows)) indices.add(i);
	for (const row of rows) if (row.verdict.state === 'unchecked') indices.add(row.index);
	return [...indices].sort((a, b) => a - b);
}

/** Whether a row to fix repeats a unique value an earlier row took (Go's `clashes_with`, on any field). */
const clashes = (errors: Record<string, string[]>): boolean =>
	Object.values(errors).some((codes) => codes.includes('clashes_with'));

/**
 * The later rows a recheck of `rechecked` left stale, known once `rechecked` were answered; a row rechecked itself,
 * or left out, is not one:
 *   - a ready row that takes a value a rechecked row before it now takes: Go would answer it a repeat (review M-6);
 *   - a row to fix for `clashes_with` after a rechecked row that gave up a value it took (`before`, the values each
 *     rechecked row took at its last answer): the clash may be gone (review O-1). One whose first answer named its
 *     values is stale when they meet the freed ones; one Go answered a clash at once names none, so it is stale
 *     whenever a row before it freed a value.
 */
export function laterStale<Row>(
	rows: readonly DraftRow<Row>[],
	rechecked: readonly number[],
	before: (index: number) => readonly string[]
): number[] {
	// each value a rechecked row now takes, and each one it gave up, with the first such row
	const taken = new Map<string, number>();
	const freed = new Map<string, number>();
	let firstFreeing = Infinity;
	const keepFirst = (map: Map<string, number>, value: string, index: number) => {
		if ((map.get(value) ?? Infinity) > index) map.set(value, index);
	};
	for (const index of rechecked) {
		const rechecked = rows[index];
		// a row left out takes nothing: what it held is freed (review R2-1)
		const verdict = rechecked?.excluded ? undefined : rechecked?.verdict;
		const now = verdict?.state === 'ready' ? (verdict.takes?.values ?? []) : [];
		for (const value of now) keepFirst(taken, value, index);
		for (const value of before(index))
			if (!now.includes(value)) {
				keepFirst(freed, value, index);
				firstFreeing = Math.min(firstFreeing, index);
			}
	}
	if (taken.size === 0 && freed.size === 0) return [];
	const sent = new Set(rechecked);
	const meets = (map: ReadonlyMap<string, number>, values: readonly string[], index: number) =>
		values.some((value) => (map.get(value) ?? Infinity) < index);
	return rows
		.filter((row) => {
			if (sent.has(row.index) || row.excluded) return false;
			const { verdict } = row;
			if (verdict.state === 'ready') return meets(taken, verdict.takes?.values ?? [], row.index);
			if (verdict.state !== 'fix' || !clashes(verdict.errors)) return false;
			return verdict.takes
				? meets(freed, verdict.takes.values, row.index)
				: firstFreeing < row.index;
		})
		.map((row) => row.index);
}
