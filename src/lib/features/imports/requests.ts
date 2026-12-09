/**
 * The requests of a run, dry or committing: the rows in the kind's order cut into chunks (`chunkRows`, a group never
 * split), each chunk's body with every row in its context, and the verdicts its answer gives. Shared by the checker
 * and the runner. Pure.
 */
import { chunkRows } from './chunks.ts';
import type {
	BulkImportBody,
	BulkImportRowResult,
	DraftRow,
	ImportKind,
	RowVerdict
} from './types.ts';

/** What every request of one import carries. */
export interface ImportSource<Row> {
	readonly kind: ImportKind<Row>;
	readonly importId: string;
	readonly fileName: string;
	/** Every row of the import, in file order (a row's context may name another). */
	readonly rows: readonly DraftRow<Row>[];
}

/** One request's body: `rows` in their context, after the requests that held `earlier`. */
export function requestBody<Row>(
	source: ImportSource<Row>,
	rows: readonly DraftRow<Row>[],
	earlier: ReadonlySet<number>,
	opts: { dryRun: boolean; last: boolean }
): BulkImportBody<Row> {
	const inRequest = new Set(rows.map((row) => row.index));
	return {
		dry_run: opts.dryRun,
		import_id: source.importId,
		file_name: source.fileName,
		last_chunk: opts.last,
		rows: rows.map((row) => source.kind.context(row, earlier, inRequest, source.rows))
	};
}

/**
 * `rows` in the kind's order, cut into requests. A chunk's size is measured with every other row taken as sent
 * earlier: the largest its body can be.
 */
export function planRequests<Row>(
	source: ImportSource<Row>,
	rows: readonly DraftRow<Row>[]
): DraftRow<Row>[][] {
	if (rows.length === 0) return [];
	const { order, groupOf } = source.kind.order(rows);
	const byIndex = new Map(rows.map((row) => [row.index, row]));
	const ordered = order.flatMap((index) => byIndex.get(index) ?? []);
	const everyRow = new Set(byIndex.keys());
	return chunkRows(
		ordered,
		(part) => JSON.stringify(requestBody(source, part, everyRow, { dryRun: false, last: false })),
		{ groupOf }
	);
}

/**
 * The verdict of each row of a chunk from Go's answer (`index` is the row's place in the request). A row of a
 * committed chunk is created (Go names its id); a row of a dry run or of a refused chunk is ready or needs a fix.
 */
export function verdictsOf<Row>(
	chunk: readonly DraftRow<Row>[],
	results: readonly BulkImportRowResult[],
	committed: boolean
): Map<number, RowVerdict> {
	const verdicts = new Map<number, RowVerdict>();
	for (const result of results) {
		const row = chunk[result.index];
		if (!row) continue;
		const warnings = result.warnings ?? [];
		verdicts.set(
			row.index,
			!result.ok
				? { state: 'fix', errors: result.errors ?? {} }
				: committed
					? { state: 'created', id: result.id ?? '', warnings }
					: { state: 'ready', warnings }
		);
	}
	return verdicts;
}
