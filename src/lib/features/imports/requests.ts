/**
 * The requests of a run, dry or committing: the rows in the kind's order cut into chunks (`chunkRows`, a group never
 * split), each chunk's body with every row in its context, the source keys a per-row kind's dry run assumes, and the
 * verdicts its answer gives. Shared by the checker and the runner. Pure.
 */
import { chunkRows } from './chunks.ts';
import type { BulkImportBody, DraftRow, ImportKind, RowAnswer, RowVerdict } from './types.ts';

/** What every request of one import carries. */
export interface ImportSource<Row> {
	readonly kind: ImportKind<Row>;
	readonly importId: string;
	readonly fileName: string;
	/** Every row of the import, in file order (a row's context may name another). */
	readonly rows: readonly DraftRow<Row>[];
}

/** The source keys a dry run takes as landed, per kind (`assume_keys`). */
type AssumedKeys = Record<string, string[]>;

/**
 * One request's body: `rows` in their context, after the requests that held `earlier`. `assume` (a per-row kind's dry
 * run only: Go refuses it on a commit) is the keys it takes as landed.
 */
export function requestBody<Row>(
	source: ImportSource<Row>,
	rows: readonly DraftRow<Row>[],
	earlier: ReadonlySet<number>,
	opts: { dryRun: boolean; last: boolean; assume?: AssumedKeys }
): BulkImportBody<Row> {
	const inRequest = new Set(rows.map((row) => row.index));
	return {
		dry_run: opts.dryRun,
		import_id: source.importId,
		file_name: source.fileName,
		last_chunk: opts.last,
		...(opts.dryRun && opts.assume ? { assume_keys: opts.assume } : {}),
		rows: rows.map((row) => source.kind.context(row, earlier, inRequest, source.rows))
	};
}

/**
 * The keys a per-row kind's dry run of `chunk` assumes (`docs/import/workbook-v1.md`, "Dry run"): each key of the chunk
 * that a row outside it, earlier in the file, not left out and judged to land as a new record, holds. A dry run writes
 * nothing, so without them Go would take the repeat as the first; with them it answers `duplicate_in_workbook`, as the
 * commit will. None for a strict kind, or when no key repeats.
 */
export function assumedKeys<Row>(
	kind: ImportKind<Row>,
	rows: readonly DraftRow<Row>[],
	chunk: readonly DraftRow<Row>[]
): AssumedKeys | undefined {
	const keyOf = kind.perRow?.keyOf;
	if (!keyOf) return undefined;
	const inChunk = new Set(chunk.map((row) => row.index));
	// the first row outside the chunk that lands each key (a key already there is Go's to know)
	const landsFirst = new Map<string, number>();
	for (const row of rows) {
		const { verdict } = row;
		if (inChunk.has(row.index) || row.excluded || verdict.state !== 'ready') continue;
		if (verdict.lands === 'already_there') continue;
		const key = keyOf(row.row);
		if (key && !landsFirst.has(key)) landsFirst.set(key, row.index);
	}
	const keys = new Set<string>();
	for (const row of chunk) {
		const key = keyOf(row.row);
		const first = landsFirst.get(key);
		if (key && first !== undefined && first < row.index) keys.add(key);
	}
	return keys.size > 0 ? { [kind.key]: [...keys] } : undefined;
}

/**
 * `rows` in the kind's order, cut into requests. A chunk's size is measured with every other row taken as sent
 * earlier and, for a per-row kind, every key of the chunk assumed: the largest its body can be.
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
	const keyOf = source.kind.perRow?.keyOf;
	const encode = (part: DraftRow<Row>[]) => {
		const body = requestBody(source, part, everyRow, { dryRun: false, last: false });
		if (!keyOf) return JSON.stringify(body);
		return JSON.stringify({
			...body,
			assume_keys: { [source.kind.key]: part.map((row) => keyOf(row.row)) }
		});
	};
	return chunkRows(ordered, encode, { groupOf });
}

/** What Go said of a row it takes, as a verdict carries it: only what the answer holds. */
function taken(answer: RowAnswer) {
	return {
		warnings: answer.warnings ?? [],
		...(answer.state === 'incomplete' || answer.state === 'already_there'
			? { lands: answer.state }
			: {}),
		...(answer.notes?.length ? { notes: answer.notes } : {}),
		...(answer.missing?.length ? { missing: answer.missing } : {})
	};
}

/**
 * The verdict of each row of a chunk from Go's answer (`index` is the row's place in the request). A row of a dry run,
 * or of a refused chunk, is ready or needs a fix; a row of a committed chunk is landed (Go names its record) or, to fix,
 * held in the Import inbox (a per-row kind: a strict commit with a row to fix is refused).
 */
export function verdictsOf<Row>(
	chunk: readonly DraftRow<Row>[],
	results: readonly RowAnswer[],
	committed: boolean
): Map<number, RowVerdict> {
	const verdicts = new Map<number, RowVerdict>();
	for (const result of results) {
		const row = chunk[result.index];
		if (!row) continue;
		const errors = result.errors ?? {};
		verdicts.set(
			row.index,
			result.state === 'to_fix'
				? committed
					? { state: 'held', errors }
					: { state: 'fix', errors }
				: committed
					? { state: 'created', id: result.id ?? '', ...taken(result) }
					: { state: 'ready', ...taken(result) }
		);
	}
	return verdicts;
}
