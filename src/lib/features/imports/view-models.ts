/**
 * What the wizard shows of an import: the Review rows (named by their sheet row, "Row 7"), a row's error as a
 * sentence, the Done counts, the file of rows not imported, and a line of the import log. Pure.
 */
import { formatCount, formatDateTime } from '#lib/utils/format.ts';
import { toCsv } from '#lib/utils/csv.ts';
import type {
	DraftRow,
	ImportKind,
	ImportLogEntry,
	ReadFailure,
	RowVerdict,
	SourceTable,
	ValueMaps,
	ValueSet
} from './types.ts';
import { valueKey, type SourceValue } from './values.ts';

/** The part of a draft the view models read. */
export interface DraftView<Row> {
	readonly kind: ImportKind<Row>;
	readonly table: SourceTable | undefined;
	readonly rows: readonly DraftRow<Row>[];
}

/** Copy for the codes every kind shares; the field's label leads it. */
const SHARED_COPY: Record<string, (label: string) => string> = {
	required: (label) => `${label} is required.`,
	invalid: (label) => `${label} is not valid.`,
	too_long: (label) => `${label} is too long.`,
	duplicate_in_import: (label) => `${label} appears more than once in the file.`
};
const UNKNOWN_CODE_COPY = 'This row cannot be imported.';
const LEFT_OUT_COPY = 'Left out of this import.';
const NOT_IMPORTED_COPY = 'Not imported.';
/** Go's warning on a created row: the person already had an account with another company and joined this one. */
const JOINED_WARNING = 'person_existed';

/** One error code of `field` as a sentence: the kind's own copy, the shared copy, or a generic line. */
function errorCopy<Row>(kind: ImportKind<Row>, field: string, code: string): string {
	const own = kind.errorCopy[code];
	if (own) return own;
	const label = kind.fields.find((f) => f.key === field)?.label ?? 'This value';
	return SHARED_COPY[code]?.(label) ?? UNKNOWN_CODE_COPY;
}

function errorCopies<Row>(kind: ImportKind<Row>, verdict: RowVerdict): string[] {
	if (verdict.state !== 'fix') return [];
	return Object.entries(verdict.errors).flatMap(([field, codes]) =>
		codes.map((code) => errorCopy(kind, field, code))
	);
}

/** The first thing to fix on a row, as a sentence; empty when there is nothing to fix. */
export function rowErrorText<Row>(kind: ImportKind<Row>, verdict: RowVerdict): string {
	return errorCopies(kind, verdict)[0] ?? '';
}

/** "Row 7": the row as the person's spreadsheet numbers it. */
function rowNumber<Row>(draft: DraftView<Row>, row: DraftRow<Row>): number {
	return draft.table?.rowNumbers[row.index] ?? row.index + 1;
}

/** `unchecked` while a check runs; `not_checked` when none runs (a dry run failed: the rows wait for another). */
type ReviewStatus = 'unchecked' | 'not_checked' | 'ready' | 'fix' | 'created' | 'excluded';

export interface ReviewRow {
	index: number;
	rowLabel: string;
	values: Record<string, string>;
	status: ReviewStatus;
	/** The first error, as a sentence; empty unless the row needs a fix. */
	error: string;
	/** Each field's first error, as a sentence (the cell it marks); none unless the row needs a fix. */
	fieldErrors: Record<string, string>;
	warnings: string[];
}

/** The first error of each field of a row that needs a fix. */
function fieldErrorsOf<Row>(kind: ImportKind<Row>, verdict: RowVerdict): Record<string, string> {
	if (verdict.state !== 'fix') return {};
	const errors: Record<string, string> = {};
	for (const [field, codes] of Object.entries(verdict.errors)) {
		if (codes[0]) errors[field] = errorCopy(kind, field, codes[0]);
	}
	return errors;
}

/** Every row of the import as Review shows it; `checking`: a dry run is running or queued. */
export function reviewRows<Row>(draft: DraftView<Row>, checking = true): ReviewRow[] {
	return draft.rows.map((row) => {
		const { verdict } = row;
		const status: ReviewStatus =
			row.excluded && verdict.state !== 'created'
				? 'excluded'
				: verdict.state === 'unchecked' && !checking
					? 'not_checked'
					: verdict.state;
		const fix = status === 'fix';
		return {
			index: row.index,
			rowLabel: `Row ${rowNumber(draft, row)}`,
			values: row.values,
			status,
			error: fix ? rowErrorText(draft.kind, verdict) : '',
			fieldErrors: fix ? fieldErrorsOf(draft.kind, verdict) : {},
			warnings: 'warnings' in verdict ? verdict.warnings : []
		};
	});
}

/** How each Review status reads in the Result column (the pill's options, one list for every row). */
export const REVIEW_STATUS_OPTIONS: ReadonlyArray<{
	value: ReviewStatus;
	label: string;
	variant: 'neutral' | 'info' | 'success' | 'danger';
}> = [
	{ value: 'unchecked', label: 'Checking', variant: 'info' },
	{ value: 'not_checked', label: 'Not checked', variant: 'neutral' },
	{ value: 'ready', label: 'Ready', variant: 'success' },
	{ value: 'fix', label: 'Needs a fix', variant: 'danger' },
	{ value: 'created', label: 'Imported', variant: 'success' },
	{ value: 'excluded', label: 'Left out', variant: 'neutral' }
];

/** A pill's options as value → label: what a sortable status column reads. */
function labelsOf<V extends string>(
	options: ReadonlyArray<{ value: V; label: string }>
): Record<V, string> {
	return Object.fromEntries(options.map((o) => [o.value, o.label])) as Record<V, string>;
}

/** Each Review status's label (`REVIEW_STATUS_OPTIONS`). */
export const REVIEW_STATUS_LABELS = labelsOf(REVIEW_STATUS_OPTIONS);

/** A tags field's text ("MR, Area Manager") as its tags, and back. */
export const tags = {
	of: (text: string): string[] =>
		text
			.split(/[,;]/)
			.map((tag) => tag.trim())
			.filter(Boolean),
	text: (list: readonly string[]): string => list.join(', ')
};

/** "1 row", "2,400 rows". */
function rowsText(n: number): string {
	return `${formatCount(n)} ${n === 1 ? 'row' : 'rows'}`;
}

/** The Review toolbar: "2,400 rows · 2,390 ready · 10 need a fix". */
export function reviewSummary(counts: { all: number; ready: number; fix: number }): string {
	const fix = `${formatCount(counts.fix)} ${counts.fix === 1 ? 'needs' : 'need'} a fix`;
	return `${rowsText(counts.all)} · ${formatCount(counts.ready)} ready · ${fix}`;
}

/** "1,000 of 2,400": the part of a whole done so far. */
export function ofText(done: number, total: number): string {
	return `${formatCount(done)} of ${formatCount(total)}`;
}

/** Why a file gave no table, as the Upload step says it. */
export const READ_FAILURE_COPY: Record<ReadFailure, string> = {
	unreadable: 'This file could not be read. Save it as .xlsx or .csv and try again.',
	empty: 'The file has no rows.',
	too_many_rows: 'This file has more than 20,000 rows. Split it into smaller files.'
};

/** "The import stopped at chunk 3: <reason>. Rows before it were imported." */
export function stoppedText(chunk: number, reason: string): string {
	const sentence = /[.!?]$/.test(reason) ? reason : `${reason}.`;
	return `The import stopped at chunk ${formatCount(chunk)}: ${sentence} Rows before it were imported.`;
}

/** The file of rows not imported: the picked file's name without its extension, then `-not-imported.csv`. */
export function notImportedFileName(fileName: string): string {
	return `${fileName.replace(/\.[^.]*$/, '') || 'import'}-not-imported.csv`;
}

/** Each distinct value of one value set in the file, with how many rows carry it and the target it maps to now. */
export function valueRows(
	draft: {
		readonly values: Readonly<Record<string, readonly SourceValue[]>>;
		readonly maps: ValueMaps;
	},
	set: Pick<ValueSet, 'key'>
): Array<{ value: string; key: string; rows: string; target: string }> {
	return (draft.values[set.key] ?? []).map(({ value, count: n }) => {
		const key = valueKey(value);
		return { value, key, rows: rowsText(n), target: draft.maps[set.key]?.[key] ?? '' };
	});
}

/**
 * The Done counts: created, joined (created, the person already had an account elsewhere), left out by the person,
 * and the rest (not imported); they add up to every row. While a run is stopped, `refused` are the rows of the chunk
 * that stopped it: only they count as not imported (the rows not sent yet go on after the re-check).
 */
export function doneSummary<Row>(
	draft: DraftView<Row>,
	refused?: readonly number[]
): {
	created: number;
	joined: number;
	skipped: number;
	failed: number;
} {
	const summary = { created: 0, joined: 0, skipped: 0, failed: 0 };
	for (const row of draft.rows) {
		if (row.verdict.state === 'created') {
			if (row.verdict.warnings.includes(JOINED_WARNING)) summary.joined++;
			else summary.created++;
		} else if (row.excluded) summary.skipped++;
		else summary.failed++;
	}
	if (refused) summary.failed = refused.length;
	return summary;
}

/**
 * The rows not imported as a CSV to fix and import again: "Row" (the sheet row), the file's own columns as read, and
 * "Error" (every error of the row, `; ` between them).
 */
export function notImportedCsv<Row>(draft: DraftView<Row>): string {
	const rows = draft.rows
		.filter((row) => row.verdict.state !== 'created')
		.map((row) => {
			const error = row.excluded
				? LEFT_OUT_COPY
				: errorCopies(draft.kind, row.verdict).join('; ') || NOT_IMPORTED_COPY;
			return [String(rowNumber(draft, row)), ...row.source, error];
		});
	return toCsv(['Row', ...(draft.table?.headers ?? []), 'Error'], rows);
}

/** How each import of the log ended (the pill's options, one list for every line). */
export const PAST_IMPORT_STATUS_OPTIONS: ReadonlyArray<{
	value: ImportLogEntry['status'];
	label: string;
	variant: 'success' | 'warning' | 'danger';
}> = [
	{ value: 'running', label: 'Running', variant: 'warning' },
	{ value: 'done', label: 'Done', variant: 'success' },
	{ value: 'stopped', label: 'Stopped', variant: 'danger' }
];

/** Each import status's label (`PAST_IMPORT_STATUS_OPTIONS`). */
export const PAST_IMPORT_STATUS_LABELS = labelsOf(PAST_IMPORT_STATUS_OPTIONS);

/** The members whose names the log's lines need (an import by LeadKart support names nobody). */
export function actorIds(entries: readonly ImportLogEntry[]): string[] {
	return entries.flatMap((entry) =>
		!entry.by_support && entry.actor_membership_id ? [entry.actor_membership_id] : []
	);
}

export interface PastImportRow {
	id: string;
	when: string;
	datetime: string;
	file: string;
	by: string;
	created: number;
	failed: number;
	/** How it ended: the pill's value (`PAST_IMPORT_STATUS_OPTIONS` gives its label and variant). */
	state: ImportLogEntry['status'];
}

/** One line of the import log. `names` resolves a membership id to a name; LeadKart support is never named. */
export function pastImportRow(
	entry: ImportLogEntry,
	names: (membershipId: string) => string
): PastImportRow {
	return {
		id: entry.id,
		when: formatDateTime(entry.started_at),
		datetime: entry.started_at,
		file: entry.file_name,
		by: entry.by_support ? 'LeadKart support' : names(entry.actor_membership_id ?? ''),
		created: entry.created_count,
		failed: entry.failed_count,
		state: entry.status
	};
}
