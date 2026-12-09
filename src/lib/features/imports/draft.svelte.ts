/**
 * One import in the making: the file read, which column fills which field, how its values map to the company's, and
 * every row with its verdict. The wizard's steps read it; the checker and the runner write verdicts into it. Rows are
 * `$state.raw`: a change replaces the array and the changed rows, so a 20,000-row file is never deeply proxied.
 *
 * The rows are built when the Review step opens, from the source cells under the chosen columns, with the person's
 * edits on top (Back to Values and Next again keeps them). Rows the kind's local checks flag (a repeated email) need a
 * fix and are never sent; a row whose local flag clears waits for a recheck.
 */
import { suggestColumns } from './columns.ts';
import { readSpreadsheet } from './read-file.ts';
import { applyLocalChecks, buildRows, type RowEdits } from './rows.ts';
import type { DraftRow, ImportKind, RowVerdict, SourceTable, ValueMaps } from './types.ts';
import { matchByLabel, sourceValues, valueKey } from './values.ts';

type ImportStep = 'upload' | 'columns' | 'values' | 'review' | 'done';

interface ImportCounts {
	all: number;
	/** Judged importable and not left out: what Approve sends. */
	ready: number;
	fix: number;
	excluded: number;
	created: number;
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
	/** Maps one source value of a value set to its target; an empty target unmaps it. The person's choice stands. */
	setValue(setKey: string, source: string, target: string): void;
	/**
	 * Pre-selects the target of every source value of a list-backed value set whose text is a target's label (trimmed,
	 * case-insensitive), unless the value is matched already or the person chose for it. Reads the lists as they are
	 * now: call it again once they load.
	 */
	matchValues(): void;
	edit(index: number, field: string, value: string): void;
	exclude(index: number, on: boolean): void;
	/**
	 * The checker's and the runner's verdicts, by row index. A created row keeps its verdict; a row left out or flagged
	 * takes only `created`.
	 */
	setVerdicts(verdicts: ReadonlyMap<number, RowVerdict>): void;
	reset(): void;
}

const UNCHECKED: RowVerdict = { state: 'unchecked' };
const NONE: ReadonlySet<number> = new Set();

export function createImportDraft<Row>(kind: ImportKind<Row>): ImportDraft<Row> {
	let importId = $state(crypto.randomUUID());
	let step = $state<ImportStep>('upload');
	let fileName = $state('');
	let table = $state.raw<SourceTable | undefined>();
	let columns = $state.raw<Record<string, number | null>>({});
	let maps = $state.raw<ValueMaps>({});
	let rows = $state.raw<DraftRow<Row>[]>([]);
	// the person's edits by row, kept across a rebuild of the rows; the rows the local checks flagged last
	let edits: RowEdits = {};
	// the values the person matched or unmatched themself (`set:value`): never pre-selected over
	let chosen: Record<string, true> = {};
	let flagged = $state.raw<ReadonlySet<number>>(NONE);
	let reading: AbortController | undefined;

	const counts = $derived.by(() => {
		const c: ImportCounts = { all: rows.length, ready: 0, fix: 0, excluded: 0, created: 0 };
		for (const row of rows) {
			if (row.verdict.state === 'created') c.created++;
			else if (row.excluded) c.excluded++;
			else if (row.verdict.state === 'ready') c.ready++;
			else if (row.verdict.state === 'fix') c.fix++;
		}
		return c;
	});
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
		maps = {};
		rows = [];
		edits = {};
		chosen = {};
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
			if (step === 'review') return counts.ready > 0;
			return step === 'values';
		},

		async load(file) {
			reading?.abort();
			const controller = new AbortController();
			reading = controller;
			const read = await readSpreadsheet(file, controller.signal);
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
			else if (step === 'review' && counts.created === 0) {
				// what was imported fixed the columns and the values: only an import with nothing created goes back
				step = kind.valueSets.length > 0 ? 'values' : 'columns';
			} else if (step === 'done') step = 'review';
		},

		setValue(setKey, source, target) {
			chosen = { ...chosen, [`${setKey}:${valueKey(source)}`]: true };
			const set = { ...maps[setKey] };
			if (target) set[valueKey(source)] = target;
			else delete set[valueKey(source)];
			maps = { ...maps, [setKey]: set };
		},

		matchValues() {
			let next: Record<string, Record<string, string>> | undefined;
			for (const set of kind.valueSets) {
				if (set.target.kind !== 'options') continue;
				const found = matchByLabel(set.target.options(), sourceValues(table, columns, set));
				for (const [key, target] of Object.entries(found)) {
					if (chosen[`${set.key}:${key}`] || maps[set.key]?.[key]) continue;
					next ??= { ...maps };
					next[set.key] = { ...next[set.key], [key]: target };
				}
			}
			if (next) maps = next;
		},

		edit(index, field, value) {
			const row = rows[index];
			if (!row || row.verdict.state === 'created') return;
			edits = { ...edits, [index]: { ...edits[index], [field]: value } };
			const values = { ...row.values, [field]: value };
			setChecked(
				withRow(index, (r) => ({ ...r, values, row: kind.toRow(values, maps), verdict: UNCHECKED }))
			);
		},

		exclude(index, on) {
			if (rows[index]?.excluded !== !on) return;
			setChecked(withRow(index, (row) => ({ ...row, excluded: on })));
		},

		setVerdicts(verdicts) {
			if (verdicts.size === 0) return;
			rows = rows.map((row) => {
				const verdict = verdicts.get(row.index);
				// what a commit created stays created; a row left out or flagged keeps its own verdict, whatever Go said
				if (!verdict || row.verdict.state === 'created') return row;
				if (verdict.state !== 'created' && (row.excluded || flagged.has(row.index))) return row;
				return verdict.state === 'created'
					? { ...row, verdict, createdId: verdict.id }
					: { ...row, verdict };
			});
		},

		reset() {
			clear();
		}
	};
}
