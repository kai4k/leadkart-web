/**
 * One import in the making: the file read, which column fills which field, how its values map to the company's, and
 * every row with its verdict. The wizard's steps read it; the checker and the runner write verdicts into it. Rows are
 * `$state.raw`: a change replaces the array and the changed rows, so a 20,000-row file is never deeply proxied.
 *
 * The rows are built when the Review step opens, from the source cells under the chosen columns, with the person's
 * edits on top (Back to Values and Next again keeps them). Rows the kind's local checks flag (a repeated email) need a
 * fix and are never sent; a row whose local flag clears waits for a recheck.
 */
import { suggestColumns } from './import-column-matching.ts';
import { readSpreadsheet } from './read-file.ts';
import { applyLocalChecks, buildRows, isLanded, valuesOf, type RowEdits } from './import-rows.ts';
import type {
	DraftRow,
	ImportKind,
	ImportKindKey,
	RowVerdict,
	SourceTable,
	ValueMaps
} from './types.ts';
import {
	matchByLabel,
	matchOf,
	sourceValues,
	valueKey,
	type SourceValue
} from './import-distinct-values.ts';

type ImportStep = 'upload' | 'columns' | 'values' | 'review' | 'done';

interface ImportCounts {
	all: number;
	/** Judged importable and not left out. */
	ready: number;
	fix: number;
	excluded: number;
	/** Landed by a commit (a record, or a key already there). */
	created: number;
	/** Held by a commit in the Import inbox (a per-row kind). */
	held: number;
	/** What Approve sends: the ready rows, and for a per-row kind the rows to fix too (Go holds them in the inbox). */
	toSend: number;
}

export interface ImportDraft<Row> {
	readonly kind: ImportKind<Row>;
	/** The import's id in Go's log: one per file loaded (a reset starts another); every chunk of it carries it. */
	readonly importId: string;
	readonly step: ImportStep;
	readonly fileName: string;
	readonly table: SourceTable | undefined;
	/** Each field's column (its index in `table.headers`), or null. */
	readonly columns: Readonly<Record<string, number | null>>;
	/** The distinct values of each value set's column in the file, by set: read once per file and columns. */
	readonly values: Readonly<Record<string, readonly SourceValue[]>>;
	/** Each row of the file as field values under the chosen columns (no edits): read when a search target asks. */
	readonly fileValues: readonly Readonly<Record<string, string>>[];
	/**
	 * How each value set's source values map to targets: a value written as a list target's label (trimmed,
	 * case-insensitive) is matched for the person, following the list as it loads; the person's own pick or unmatch
	 * stands over it.
	 */
	readonly maps: ValueMaps;
	/** Every row of the file, in file order: `rows[i].index === i`. */
	readonly rows: readonly DraftRow<Row>[];
	/** The rows the kind's local checks flag (a repeated email): they need a fix and are never sent. */
	readonly flagged: ReadonlySet<number>;
	readonly counts: ImportCounts;
	readonly hasDraft: boolean;
	/** Whether this step's Next may go on (Columns: every required field has a column). */
	readonly canNext: boolean;
	/** Reads the file (rejects with `ReadFileError` when it gives no table) and opens the first step it needs. */
	load(file: File): Promise<void>;
	setColumn(field: string, column: number | null): void;
	next(): void;
	back(): void;
	/** The person maps one source value of a value set to its target; an empty target leaves it unmatched. */
	setValue(setKey: string, source: string, target: string): void;
	/**
	 * The person's edit of one field: the row is rebuilt with the value matches as they are now (a list loaded since
	 * Review opened counts), and waits for its recheck.
	 */
	edit(index: number, field: string, value: string): void;
	exclude(index: number, on: boolean): void;
	/**
	 * The checker's and the runner's verdicts, by row index. A landed row keeps its verdict against a check, and takes
	 * only a landing (a row two imports took has the runner's joined verdict, `joinVerdicts`); a row left out or flagged
	 * takes only a landing (`created`, `held`).
	 */
	setVerdicts(verdicts: ReadonlyMap<number, RowVerdict>): void;
	/**
	 * Takes a landing back: rows a run landed in one import whose other import never answered go back to unchecked, so a
	 * re-check and a new commit send them again (a row is landed only when every import that holds it has answered).
	 */
	unland(indices: readonly number[]): void;
	/** Rows an import of `kind` has answered: they are never sent to that kind again. */
	markAnswered(indices: readonly number[], kind: ImportKindKey): void;
	reset(): void;
}

const UNCHECKED: RowVerdict = { state: 'unchecked' };
const NONE: ReadonlySet<number> = new Set();

/** `matches` with `picks` over them, set by set; a pick of '' leaves its value unmatched. Sets with nothing matched are left out. */
function overlay(matches: ValueMaps, picks: ValueMaps): ValueMaps {
	const out: Record<string, Record<string, string>> = {};
	for (const key of new Set([...Object.keys(matches), ...Object.keys(picks)])) {
		const set = Object.fromEntries(
			Object.entries({ ...matches[key], ...picks[key] }).filter(([, target]) => target !== '')
		);
		if (Object.keys(set).length > 0) out[key] = set;
	}
	return out;
}

export function createImportDraft<Row>(kind: ImportKind<Row>): ImportDraft<Row> {
	let importId = $state(crypto.randomUUID());
	let step = $state<ImportStep>('upload');
	let fileName = $state('');
	let table = $state.raw<SourceTable | undefined>();
	let columns = $state.raw<Record<string, number | null>>({});
	// the person's own matches by set and value key; '' = left unmatched on purpose, over a label match
	let picked = $state.raw<ValueMaps>({});
	let rows = $state.raw<DraftRow<Row>[]>([]);
	// the person's edits by row, kept across a rebuild of the rows; the rows the local checks flagged last
	let edits: RowEdits = {};
	let flagged = $state.raw<ReadonlySet<number>>(NONE);
	let reading: AbortController | undefined;

	const counts = $derived.by(() => {
		const c: ImportCounts = {
			all: rows.length,
			ready: 0,
			fix: 0,
			excluded: 0,
			created: 0,
			held: 0,
			toSend: 0
		};
		for (const row of rows) {
			if (row.verdict.state === 'created') c.created++;
			else if (row.verdict.state === 'held') c.held++;
			else if (row.excluded) c.excluded++;
			else if (row.verdict.state === 'ready') c.ready++;
			else if (row.verdict.state === 'fix') c.fix++;
		}
		c.toSend = c.ready + (kind.perRow ? c.fix : 0);
		return c;
	});
	// each value set's distinct source values: a pick does not rescan the rows
	const values = $derived.by(() =>
		Object.fromEntries(kind.valueSets.map((set) => [set.key, sourceValues(table, columns, set)]))
	);
	// read only when a search target asks (a manager named in the file): never on a pick or a render
	const fileValues = $derived(
		table ? table.rows.map((source) => valuesOf(kind, columns, source, undefined)) : []
	);
	// label matches of the list-backed sets: recomputed when the file, the columns or a list (loading) changes
	const labelMatches = $derived.by((): ValueMaps =>
		Object.fromEntries(
			kind.valueSets.flatMap((set) =>
				set.target.kind === 'options'
					? [[set.key, matchByLabel(set.target.options(), values[set.key] ?? [])]]
					: []
			)
		)
	);
	const maps = $derived(overlay(labelMatches, picked));
	const columnsDone = $derived(
		kind.fields.every((field) => !field.required || columns[field.key] != null)
	);

	/** Takes `next` with the kind's local checks applied. */
	function setChecked(next: readonly DraftRow<Row>[]): void {
		const checked = applyLocalChecks(kind, next, flagged);
		rows = checked.rows;
		flagged = checked.flagged;
	}

	function openReview(): void {
		const left = rows;
		flagged = NONE;
		setChecked(
			table
				? buildRows(kind, table, columns, maps, edits, (index) => left[index]?.excluded === true)
				: []
		);
		step = 'review';
	}

	/** Row `index` through `change`, in a new rows array (the other rows are kept). */
	function withRow(index: number, change: (row: DraftRow<Row>) => DraftRow<Row>): DraftRow<Row>[] {
		return rows.map((row) => (row.index === index ? change(row) : row));
	}

	/** Back to an empty draft: a new import, with a new id in Go's log. */
	function clear(): void {
		importId = crypto.randomUUID();
		reading?.abort();
		reading = undefined;
		step = 'upload';
		fileName = '';
		table = undefined;
		columns = {};
		picked = {};
		rows = [];
		edits = {};
		flagged = NONE;
	}

	return {
		kind,
		get importId() {
			return importId;
		},
		get step() {
			return step;
		},
		get fileName() {
			return fileName;
		},
		get table() {
			return table;
		},
		get columns() {
			return columns;
		},
		get values() {
			return values;
		},
		get fileValues() {
			return fileValues;
		},
		get maps() {
			return maps;
		},
		get rows() {
			return rows;
		},
		get flagged() {
			return flagged;
		},
		get counts() {
			return counts;
		},
		get hasDraft() {
			return table !== undefined;
		},
		get canNext() {
			if (step === 'upload') return table !== undefined;
			if (step === 'columns') return columnsDone;
			if (step === 'review') return counts.toSend > 0;
			return step === 'values';
		},

		async load(file) {
			reading?.abort();
			const controller = new AbortController();
			reading = controller;
			const read = await readSpreadsheet(file, controller.signal, kind.cells);
			if (reading !== controller) return; // another file was picked meanwhile
			reading = undefined;
			clear();
			fileName = file.name;
			table = read;
			const recognised = kind.recognise(read.headers);
			columns = recognised ?? suggestColumns(kind.fields, read.headers);
			if (!recognised) step = 'columns';
			else if (kind.valueSets.length > 0) step = 'values';
			else openReview();
		},

		setColumn(field, column) {
			columns = { ...columns, [field]: column };
		},

		next() {
			if (step === 'upload' && table) step = 'columns';
			else if (step === 'columns' && columnsDone) {
				if (kind.valueSets.length > 0) step = 'values';
				else openReview();
			} else if (step === 'values') openReview();
			else if (step === 'review') step = 'done';
		},

		back() {
			if (step === 'columns') step = 'upload';
			else if (step === 'values') step = 'columns';
			else if (step === 'review' && counts.created + counts.held === 0) {
				// what was imported fixed the columns and the values: only an import with nothing created goes back
				step = kind.valueSets.length > 0 ? 'values' : 'columns';
			} else if (step === 'done') step = 'review';
		},

		setValue(setKey, source, target) {
			picked = { ...picked, [setKey]: { ...picked[setKey], [valueKey(source)]: target } };
		},

		edit(index, field, value) {
			const row = rows[index];
			if (!row || isLanded(row.verdict)) return;
			edits = { ...edits, [index]: { ...edits[index], [field]: value } };
			const fieldValues = { ...row.values, [field]: value };
			setChecked(
				withRow(index, (r) => ({
					...r,
					values: fieldValues,
					row: kind.toRow(fieldValues, matchOf(maps, kind.valueSets)),
					verdict: UNCHECKED
				}))
			);
		},

		exclude(index, on) {
			const row = rows[index];
			if (!row || row.excluded !== !on || isLanded(row.verdict)) return;
			setChecked(withRow(index, (row) => ({ ...row, excluded: on })));
		},

		setVerdicts(verdicts) {
			if (verdicts.size === 0) return;
			rows = rows.map((row) => {
				const verdict = verdicts.get(row.index);
				// what a commit landed stays landed; a row left out or flagged keeps its own verdict, whatever Go said
				if (!verdict || (isLanded(row.verdict) && !isLanded(verdict))) return row;
				if (!isLanded(verdict) && (row.excluded || flagged.has(row.index))) return row;
				return verdict.state === 'created'
					? { ...row, verdict, createdId: verdict.id }
					: { ...row, verdict };
			});
		},

		unland(indices) {
			if (indices.length === 0) return;
			// the rows are in file order: a row's index is its place
			const next = [...rows];
			for (const index of indices) {
				const row = next[index];
				if (!row || !isLanded(row.verdict)) continue;
				const { createdId: _id, ...rest } = row;
				next[index] = { ...rest, verdict: UNCHECKED };
			}
			rows = next;
		},

		markAnswered(indices, kind) {
			if (indices.length === 0) return;
			const next = [...rows];
			for (const index of indices) {
				const row = next[index];
				if (row && !row.answered?.includes(kind))
					next[index] = { ...row, answered: [...(row.answered ?? []), kind] };
			}
			rows = next;
		},

		reset() {
			clear();
		}
	};
}
