/**
 * The rows of an import as plain data: built from the file under the chosen columns (with the person's edits on top),
 * the kind's local checks applied, and the row sets the checker and the runner work from. Pure; the draft holds the
 * state.
 */
import type { DraftRow, ImportKind, RowVerdict, SourceTable, ValueMaps } from './types.ts';
import { matchOf } from './values.ts';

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

/**
 * The later ready rows a recheck of `rechecked` left stale (review M-6): each takes a value a rechecked row before it
 * now takes (its new answer), so Go would answer it as a repeat of that row and Review would still say ready. Known
 * once `rechecked` were answered; a row rechecked itself, or left out, is not one.
 */
export function laterTakers<Row>(
	rows: readonly DraftRow<Row>[],
	rechecked: readonly number[]
): number[] {
	// each value a rechecked row now takes, with the first such row
	const first = new Map<string, number>();
	for (const index of rechecked) {
		const verdict = rows[index]?.verdict;
		if (verdict?.state !== 'ready') continue;
		for (const value of verdict.takes?.values ?? [])
			if ((first.get(value) ?? Infinity) > index) first.set(value, index);
	}
	if (first.size === 0) return [];
	const sent = new Set(rechecked);
	return rows
		.filter(
			(row) =>
				!sent.has(row.index) &&
				!row.excluded &&
				row.verdict.state === 'ready' &&
				(row.verdict.takes?.values ?? []).some(
					(value) => (first.get(value) ?? Infinity) < row.index
				)
		)
		.map((row) => row.index);
}
