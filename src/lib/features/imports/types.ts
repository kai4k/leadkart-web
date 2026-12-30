/**
 * The shapes of a bulk import (plan 2): the table a file is read into, the fields and value sets a kind of import
 * offers, the rows of an import with their verdicts, and a chunk's request and answer.
 */
import type { Snippet } from 'svelte';
import type { z } from 'zod';
import type {
	ImportKind,
	ImportLogEntry as ImportLogEntrySchema
} from '#lib/api/generated/contract/imports.ts';
import type { RowTakes } from './import-taken-values.ts';
import type { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import type { QueryLike } from '#lib/components/feedback/index.ts';

/** What can be imported; Go's `ImportKind` is the list. */
export type ImportKindKey = z.infer<typeof ImportKind>;

/** One line of the company's import log (Go's `ImportLogEntry`): a file, who imported it, what it created. */
export type ImportLogEntry = z.output<typeof ImportLogEntrySchema>;

/** The first sheet of a file that holds anything: its header row and the rows under it, as text. */
export interface SourceTable {
	sheet: string;
	headers: string[];
	/** Every row padded to `headers.length`; cells trimmed; blank rows dropped. */
	rows: string[][];
	/** Parallel to `rows`: each row's number in the sheet as Excel shows it (1-based, the header row counted). */
	rowNumbers: number[];
}

/**
 * How the reader reads a cell: `shown`, as Excel shows it (the team import); `values`, Excel's formatting undone and
 * nothing else (the workbook kinds, `docs/import/workbook-v1.md` "Value formats", as the CLI reads them): a date cell
 * is `YYYY-MM-DD`, a percent its percent, a number its digits (15 significant, no grouping or exponent), TRUE/FALSE as
 * written, an error value empty. Go parses every value.
 */
export type CellReading = 'shown' | 'values';

/** Why a file gave no table: not a spreadsheet, nothing in it, or more rows than one import takes. */
export type ReadFailure = 'unreadable' | 'empty' | 'too_many_rows';

/** The most rows one file may hold (the header row not counted). */
export const MAX_FILE_ROWS = 20_000;
/** The largest file the upload accepts. */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** One field a kind of import fills, and the header names that suggest a column for it. */
export interface ImportField {
	key: string;
	label: string;
	required: boolean;
	aliases: readonly string[];
	/** How a cell is edited in Review: text, or with a keyboard and tidy-up of its own (`email`, `phone`), or as tags. */
	editor: 'text' | 'email' | 'phone' | 'tags';
}

/**
 * Where Go lands a row, or would (a dry run): the bulk contract's four states. A per-row kind (the workbook kinds,
 * ADR 0081) answers any of them; a strict kind (the team) answers `created` or `to_fix`.
 */
export type RowState = 'created' | 'incomplete' | 'already_there' | 'to_fix';

/** An optional value Go could not keep and left empty: the field, why, and the cell as the file had it. */
export interface RowNote {
	field: string;
	code: string;
	original?: string;
}

/**
 * One row's answer from a chunk, one shape for every kind's contract (`index` is the row's place in its request).
 * `errors`: why a `to_fix` row cannot land, each field's codes (`''`: the row as a whole); `missing`: the fields an
 * `incomplete` record misses; `warnings` (a strict kind) and `notes` (a per-row kind): what Go said of a row it takes.
 */
export interface RowAnswer {
	index: number;
	state: RowState;
	id?: string;
	errors?: Record<string, string[]>;
	warnings?: string[];
	notes?: RowNote[];
	missing?: string[];
	/** The unique values the row takes, each named with its kind (`import-taken-values.ts`), and its source key (a per-row kind). */
	takes?: RowTakes;
}

/**
 * A "type to find" picker a value set maps onto (the manager column's members). The return type of the shared
 * typeahead every directory picker is built on (`createDirectoryPicker` returns one), read for its options: derived
 * here rather than from `features/users` so this feature stays a leaf the users gateway can import.
 */
export type PickerLike = ReturnType<
	typeof createTypeahead<unknown, unknown, { value: string; label: string }>
>;

/**
 * The values of one column the person maps to what the company has (roles by name, a manager by name). `column` is
 * the FIELD whose column holds them; `split` cuts a cell holding several (`Role A, Role B`); `skip` leaves a value out
 * of the list (an email that needs no mapping). `plural` names what the target lists ("roles"): "Couldn't load roles".
 */
export interface ValueSet {
	key: string;
	label: string;
	plural: string;
	column: string;
	split?: RegExp;
	skip?: (value: string) => boolean;
	target:
		| {
				kind: 'options';
				options: () => ReadonlyArray<{ value: string; label: string }>;
				/**
				 * The query that reads the list: Values shows its loading and failure states (`QueryState`), and the check
				 * waits while it has no list yet (a value would read unmatched). None: the list is at hand.
				 */
				query?: QueryLike<unknown>;
		  }
		| {
				kind: 'search';
				/** Made once as Values opens; `file` reads each row of the file as field values (a manager can be one). */
				picker: (file: () => readonly Readonly<Record<string, string>>[]) => PickerLike;
		  };
	required: boolean;
}

/** Per value set, each source value (by `valueKey`: trimmed, lower case) and what it maps to. */
export type ValueMaps = Readonly<Record<string, Readonly<Record<string, string>>>>;

/**
 * What one source value of value set `set` is matched to now (`undefined`: unmatched), as the draft resolves it: a
 * kind reads its matches through this, never by keying the maps itself.
 */
export type ValueMatch = (set: string, source: string) => string | undefined;

/**
 * The request every kind's bulk endpoint takes (the generated `BulkImportUsersRequest` for the users kind). A per-row
 * kind's dry run may carry `assume_keys`: the source keys, per kind, it takes as landed (never on a commit).
 */
export type BulkImportBody<Row> = {
	dry_run: boolean;
	import_id: string;
	file_name: string;
	last_chunk: boolean;
	assume_keys?: Record<string, string[]>;
	/**
	 * A kind that lands a row as several (a workbook sheet) sends a request to one of them: the kind this one is for
	 * (`PlannedRequest.leg`). None: the request goes to every kind that takes a row of it (a dry run).
	 */
	leg?: ImportKindKey;
	/**
	 * The values these rows take that an earlier chunk of the import took, each named with its kind, with the row that
	 * took it first (`import-taken-values.ts`): the gateway sends each kind its own as `assume_taken` (lane DR, BFF 5y).
	 */
	taken?: Record<string, string>;
	/** One kind's request, as Go takes it: the values of `taken` that are the kind's own (`assumeTakenOf`). */
	assume_taken?: Record<string, string>;
	rows: Row[];
};

/** One request of a commit: its rows, the kind of the sheet it lands as (`BulkImportBody.leg`), and whether it ends the import. */
export interface PlannedRequest<Row> {
	rows: DraftRow<Row>[];
	leg?: ImportKindKey;
	/** The last request of its import: Go ends the import with it. */
	last: boolean;
}

/** What one chunk got: every row's answer, and whether Go refused the chunk (a strict commit with a failing row). */
export type ChunkAnswer = { refused: boolean; results: RowAnswer[] };

/**
 * What Go said of a row it takes: a strict kind's warnings; a per-row kind's notes, the fields an incomplete record
 * misses, and `lands` when the row is not a whole new record (absent: it is one).
 */
interface Taken {
	warnings: string[];
	lands?: 'incomplete' | 'already_there';
	notes?: RowNote[];
	missing?: string[];
	takes?: RowTakes;
}

/**
 * Where a row stands: not yet judged, judged importable (`ready`), needing a fix, landed by a commit (`created`: a
 * record, or a key imported before), or held by a commit in the Import inbox to fix there (`held`, a per-row kind).
 */
export type RowVerdict =
	| { state: 'unchecked' }
	| ({ state: 'ready' } & Taken)
	// a dry run's row to fix keeps what it would take (its first answer's): a commit carries it back (lane DR)
	| { state: 'fix'; errors: Record<string, string[]>; takes?: RowTakes }
	| ({ state: 'created'; id: string } & Taken)
	| { state: 'held'; errors: Record<string, string[]> };

/** One row of the file as the import holds it. */
export interface DraftRow<Row> {
	/** The row's place in `SourceTable.rows` (0-based); `rowNumbers[index]` is the row the person sees. */
	index: number;
	source: readonly string[];
	/** Each field's text: the source cell, or the person's edit. */
	values: Record<string, string>;
	/** What the kind sends for it. */
	row: Row;
	verdict: RowVerdict;
	excluded: boolean;
	createdId?: string;
	/**
	 * The kinds whose import has answered this row (a sheet that lands a row as several imports): a row taken back after
	 * a stop is sent again only as the kinds that never answered (Go refuses a key the same import already took).
	 */
	answered?: readonly ImportKindKey[];
}

/** One list of past imports: a kind's log, and what to call it when a page shows more than one. */
export interface ImportLog {
	kind: ImportKindKey;
	label: string;
}

/**
 * One kind of import (team members, products…): its fields and value sets, how a row is built and ordered, and how a
 * chunk is sent. `order` answers row indices (`DraftRow.index`) in send order; `context` is the row as sent in a request
 * holding `inRequest`, after requests holding `sentEarlier` (a manager created by an earlier chunk); `rows` is every row of the
 * import (`rows[i].index === i`), for a kind whose row names another (a manager by email).
 */
export interface ImportKind<Row> {
	key: ImportKindKey;
	/** The import logs the page lists, one list each (a sheet that lands as several kinds); none: just `key`'s. */
	logs?: readonly ImportLog[];
	title: string;
	noun: string;
	fields: readonly ImportField[];
	valueSets: readonly ValueSet[];
	template: { file: string; headers: readonly string[]; example: readonly string[][] };
	/** How the file's cells are read (`CellReading`); none: as Excel shows them. */
	cells?: CellReading;
	recognise(headers: readonly string[]): Record<string, number> | null;
	toRow(values: Record<string, string>, match: ValueMatch): Row;
	order(rows: readonly DraftRow<Row>[]): {
		order: number[];
		groupOf: (row: DraftRow<Row>) => string | undefined;
	};
	context(
		row: DraftRow<Row>,
		sentEarlier: ReadonlySet<number>,
		inRequest: ReadonlySet<number>,
		rows: readonly DraftRow<Row>[]
	): Row;
	recheckSet(index: number, rows: readonly DraftRow<Row>[]): number[];
	localChecks(rows: readonly DraftRow<Row>[]): Map<number, Record<string, string[]>>;
	errorCopy: Record<string, string>;
	send(body: BulkImportBody<Row>, commandId: string): Promise<ChunkAnswer>;
	/**
	 * How a commit's rows are cut into requests, when the kind lands them as several imports (a workbook sheet: each
	 * kind its own requests, the last of each ending its import). None: `order`, cut into chunks, the last ending the import.
	 */
	plan?(rows: readonly DraftRow<Row>[], fileName: string): PlannedRequest<Row>[];
	/**
	 * A kind that lands row by row (Go's `LandsPerRow`: the workbook kinds). A commit never refuses its chunk: every row
	 * Review sends lands, rows still to fix included (Go holds them in the app's Import inbox, `inbox`; a record that
	 * landed incomplete is finished in `completeYourData`). `cellOf` names the field of a column Go calls by another
	 * name (`gst_rate`: the GST % column's `gst_percent`), so its notes and errors mark that column's cell. `keysOf` is
	 * the keys a row holds, per kind it lands as (a dry run assumes the keys earlier chunks landed); `labels` name the
	 * fields Go's notes and gaps call by a name no field has (`gst_rate` for the GST % column). None: a strict kind, all
	 * or nothing per chunk. Where the rows held to fix are read is `heldLinks` (`workbook/workbook-pages.ts`), by the kinds that held.
	 */
	perRow?: {
		keysOf(row: Row): Array<{ kind: ImportKindKey; key: string }>;
		cellOf: Readonly<Record<string, string>>;
		labels: Readonly<Record<string, string>>;
	};
}

/** What the import wizard (`ImportWizard`) takes: the kind, where its page goes back to, and what Done offers. */
export interface ImportWizardProps<Row> {
	kind: ImportKind<Row>;
	/** Where the page's back link goes (the list the kind fills). */
	back: { href: string; label: string };
	/** The import committed every chunk (`importId` is its line in the import log). */
	onDone?: (importId: string) => void;
	/** What the Done step offers after the counts (the kind's "Open the team"). */
	afterLinks?: Snippet<[{ importId: string }]>;
	/** The page header's actions (the app's other import kinds). */
	actions?: Snippet;
}
