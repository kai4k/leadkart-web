/**
 * The requests of a run, dry or committing: the rows in the kind's order cut into chunks (`chunkRows`, a group never
 * split), each chunk's body with every row in its context, the source keys a per-row kind's dry run assumes, and the
 * verdicts its answer gives. Shared by the checker and the runner. Pure.
 */
import { chunkRows } from './chunks.ts';
import type {
	BulkImportBody,
	DraftRow,
	ImportKind,
	PlannedRequest,
	RowAnswer,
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
	opts: { dryRun: boolean; last: boolean; assume?: AssumedKeys; leg?: PlannedRequest<Row>['leg'] }
): BulkImportBody<Row> {
	const inRequest = new Set(rows.map((row) => row.index));
	return {
		dry_run: opts.dryRun,
		import_id: source.importId,
		file_name: source.fileName,
		last_chunk: opts.last,
		...(opts.dryRun && opts.assume ? { assume_keys: opts.assume } : {}),
		...(opts.leg ? { leg: opts.leg } : {}),
		rows: rows.map((row) => source.kind.context(row, earlier, inRequest, source.rows))
	};
}

/**
 * The keys a per-row kind's dry run of `chunk` assumes (`docs/import/workbook-v1.md`, "Dry run"): each key of the chunk
 * that a row outside it, earlier in the file, not left out and judged to land as a new record, holds, per kind (a key is
 * unique within a kind, not across kinds). A dry run writes nothing, so without them Go would take the repeat as the
 * first; with them it answers `duplicate_in_workbook`, as the commit will. None for a strict kind, or when no key repeats.
 */
export function assumedKeys<Row>(
	kind: ImportKind<Row>,
	rows: readonly DraftRow<Row>[],
	chunk: readonly DraftRow<Row>[]
): AssumedKeys | undefined {
	const keysOf = kind.perRow?.keysOf;
	if (!keysOf) return undefined;
	const inChunk = new Set(chunk.map((row) => row.index));
	// the first row outside the chunk that lands each key of each kind (a key already there is Go's to know)
	const landsFirst = new Map<string, number>();
	for (const row of rows) {
		const { verdict } = row;
		if (inChunk.has(row.index) || row.excluded || verdict.state !== 'ready') continue;
		if (verdict.lands === 'already_there') continue;
		for (const { kind: of, key } of keysOf(row.row)) {
			const id = `${of}\u0000${key}`;
			if (key && !landsFirst.has(id)) landsFirst.set(id, row.index);
		}
	}
	const assumed: AssumedKeys = {};
	for (const row of chunk)
		for (const { kind: of, key } of keysOf(row.row)) {
			const first = landsFirst.get(`${of}\u0000${key}`);
			if (key && first !== undefined && first < row.index && !assumed[of]?.includes(key))
				(assumed[of] ??= []).push(key);
		}
	return Object.keys(assumed).length > 0 ? assumed : undefined;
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
	const keysOf = source.kind.perRow?.keysOf;
	const encode = (part: DraftRow<Row>[]) => {
		const body = requestBody(source, part, everyRow, { dryRun: false, last: false });
		if (!keysOf) return JSON.stringify(body);
		const assume: AssumedKeys = {};
		for (const row of part)
			for (const { kind, key } of keysOf(row.row)) (assume[kind] ??= []).push(key);
		return JSON.stringify({ ...body, assume_keys: assume });
	};
	return chunkRows(ordered, encode, { groupOf });
}

/**
 * The requests of a commit of `rows`: the kind's own cut when it lands them as several imports (`ImportKind.plan`: the
 * workbook sheets' kinds, from the one plan the whole-workbook run uses), else `planRequests`, the last ending the import.
 */
export function planCommit<Row>(
	source: ImportSource<Row>,
	rows: readonly DraftRow<Row>[]
): PlannedRequest<Row>[] {
	if (source.kind.plan) return source.kind.plan(rows, source.fileName);
	const chunks = planRequests(source, rows);
	return chunks.map((chunk, n) => ({ rows: chunk, last: n === chunks.length - 1 }));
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

const LANDS_WORSE = { already_there: 0, created: 1, incomplete: 2 } as const;
const once = <T>(items: readonly T[]): T[] => [...new Set(items)];

/**
 * What two requests of a commit made of one row (a row a sheet lands as two kinds is in two requests) as one verdict: held
 * in the inbox if either held it (every reason), else landed, with the first record's id, the worst landing and every
 * note and gap. A verdict that is neither is the later's.
 */
export function joinVerdicts(a: RowVerdict, b: RowVerdict): RowVerdict {
	if (a.state === 'held' || b.state === 'held') {
		const errors: Record<string, string[]> = {};
		for (const verdict of [a, b])
			if (verdict.state === 'held')
				for (const [field, codes] of Object.entries(verdict.errors))
					errors[field] = once([...(errors[field] ?? []), ...codes]);
		return { state: 'held', errors };
	}
	if (a.state !== 'created' || b.state !== 'created') return b;
	const worse = (v: typeof a) => LANDS_WORSE[v.lands ?? 'created'];
	const lands = worse(b) > worse(a) ? b.lands : a.lands;
	const notes = [...(a.notes ?? []), ...(b.notes ?? [])].filter(
		(note, i, all) => all.findIndex((n) => JSON.stringify(n) === JSON.stringify(note)) === i
	);
	const missing = once([...(a.missing ?? []), ...(b.missing ?? [])]);
	return {
		state: 'created',
		id: a.id || b.id,
		warnings: once([...a.warnings, ...b.warnings]),
		...(lands ? { lands } : {}),
		...(notes.length > 0 ? { notes } : {}),
		...(missing.length > 0 ? { missing } : {})
	};
}
