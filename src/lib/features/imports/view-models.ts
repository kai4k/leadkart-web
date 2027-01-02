/**
 * What the wizard shows of an import: the Review rows (named by their sheet row, "Row 7"), a row's error as a
 * sentence, the Done counts, the file of rows not imported, and a line of the import log. Pure.
 */
import { formatCount, formatDateTime } from '#lib/utils/format.ts';
import { toCsv } from '#lib/utils/csv.ts';
import { attributedTo } from '#lib/utils/attribution.ts';
import type { TextFormat } from '#lib/utils/indian-formats.ts';
import type {
	DraftRow,
	ImportField,
	ImportKind,
	ImportLogEntry,
	ReadFailure,
	RowNote,
	RowVerdict,
	SourceTable,
	ValueMaps,
	ValueSet
} from './types.ts';
import { GST_FIELD } from './gst-rates.ts';
import { fieldLabel, reasonCopy } from './import-refusal-reasons.ts';
import { isLanded } from './import-rows.ts';
import { valueKey, type SourceValue } from './import-distinct-values.ts';

/** The part of a draft the view models read. */
export interface DraftView<Row> {
	readonly kind: ImportKind<Row>;
	readonly table: SourceTable | undefined;
	readonly rows: readonly DraftRow<Row>[];
}

/** What a member is found by, per owner column of the Customers sheet (the `no_member` note). */
const OWNER_KEY: Readonly<Record<string, string>> = {
	owner_mobile: 'mobile',
	owner_email: 'email'
};

/** What Go did with an optional value it could not keep (a per-row kind's notes): the value is left empty. */
const NOTE_COPY: Record<string, (label: string, original?: string, field?: string) => string> = {
	invalid: (label) => `${label} was not valid and is left empty.`,
	too_long: (label) => `${label} was too long and is left empty.`,
	invalid_characters: (label) =>
		`${label} held a character that cannot be saved and is left empty.`,
	gst_rate_not_active: (_, original) =>
		original
			? `${original}% is no longer a valid rate and is left empty: set the GST rate on the medicine.`
			: 'This GST rate is no longer valid and is left empty: set the GST rate on the medicine.',
	not_in_list: (label) => `${label} is not in your list and is left empty.`,
	inactive: (label) => `${label} is inactive and is left empty.`,
	schedule_off: (label) => `Your company does not use drug schedules: ${label} is left empty.`,
	in_future: (label) => `${label} is in the future and is left empty.`,
	negative_stock_zeroed: () => 'Opening stock was below zero and is set to 0.',
	expired_no_stock: () => 'The batch has expired: its opening stock is set to 0.',
	// a customer's owner (lane OW): nobody holds the value yet (Go quotes it masked), or the two name different people
	no_member: (label, original, field) =>
		`${[label, original].filter(Boolean).join(' ')} matches no team member yet; adding a member with this ${OWNER_KEY[field ?? ''] ?? 'value'} assigns this customer.`,
	owner_conflict: () => 'Owner email and Owner mobile name different people; the email was used.',
	// one phone is one customer (lane DR, BFF 5z): the row lands without it, incomplete
	phone_shared_blanked: () =>
		'This phone is already on another customer, so it was left empty here.',
	// an on-account entry has no due date and no bill amount (lane OA, BFF 5aa): a value is left out, the row lands
	not_applicable: (label) => `${label} left out: an on-account entry has none.`,
	// a fractional opening stock (lane LN, BFF 5ac): the batch lands incomplete with no stock, never rounded
	not_whole: (_, original) =>
		`The file said ${original ?? 'a fraction'}, which is not a whole count: the batch takes no stock until it is counted in.`,
	mapped_to_other: (_, original) =>
		`"${original ?? ''}" is not a call outcome in the list, so it is recorded as Other.`,
	next_step_waiting_for_owner: () =>
		'The note or follow-up is added when this lead is given an owner.',
	defaulted: () => 'No reason was given, so “Not given (imported)” is recorded.',
	lead_terminal: () => 'A lost lead takes no follow-up, so it is left out.'
};
const LEFT_OUT_COPY = 'Left out of this import.';
const NOT_IMPORTED_COPY = 'Not imported.';
const NOTE_FALLBACK_COPY = 'A value could not be kept and is left empty.';

/** A field as the person knows it (`fieldLabel`): its column, or the name a per-row kind gives Go's own. */
const labelOf = <Row>(kind: ImportKind<Row>, field: string): string =>
	fieldLabel(
		{ fields: kind.fields, labels: kind.perRow?.labels, cellOf: kind.perRow?.cellOf },
		field
	);

/** One error code of `field` as a sentence: the kind's own copy, the shared copy, or a generic line. */
function errorCopy<Row>(kind: ImportKind<Row>, field: string, code: string): string {
	const own = kind.errorCopy[code];
	if (own) return own;
	return reasonCopy(code, labelOf(kind, field));
}

/** The column a field of Go's marks: its own, or the one a per-row kind carries it in (`cellOf`); none: no column. */
function cellOf<Row>(kind: ImportKind<Row>, field: string): string | undefined {
	const key = kind.perRow?.cellOf[field] ?? field;
	return kind.fields.some((f) => f.key === key) ? key : undefined;
}

function noteCopy<Row>(kind: ImportKind<Row>, note: RowNote): string {
	return (
		NOTE_COPY[note.code]?.(labelOf(kind, note.field), note.original, note.field) ??
		NOTE_FALLBACK_COPY
	);
}

/** A row Go takes: each note on the cell of the value it concerns (the first one there), as a field's error is. */
function fieldNotesOf<Row>(kind: ImportKind<Row>, verdict: RowVerdict): Record<string, string> {
	if (verdict.state !== 'ready' && verdict.state !== 'created') return {};
	const notes: Record<string, string> = {};
	for (const note of verdict.notes ?? []) {
		const cell = cellOf(kind, note.field);
		if (cell !== undefined) notes[cell] ??= noteCopy(kind, note);
	}
	return notes;
}

/**
 * What Go said of a row it takes that no cell holds, as sentences: the fields the record misses, a note on a value no
 * column carries, then a strict kind's warning in the kind's words (the team's `mobile_invalid`); a warning the kind
 * has no words for is not shown.
 */
function takenNotes<Row>(kind: ImportKind<Row>, verdict: RowVerdict): string[] {
	if (verdict.state !== 'ready' && verdict.state !== 'created') return [];
	const missing = verdict.missing?.length
		? [`Missing: ${verdict.missing.map((field) => labelOf(kind, field)).join(', ')}.`]
		: [];
	const notes = (verdict.notes ?? [])
		.filter((note) => cellOf(kind, note.field) === undefined)
		.map((note) => noteCopy(kind, note));
	const warnings = verdict.warnings.flatMap((code) => kind.errorCopy[code] ?? []);
	return [...missing, ...notes, ...warnings];
}

function errorCopies<Row>(kind: ImportKind<Row>, verdict: RowVerdict): string[] {
	if (verdict.state !== 'fix' && verdict.state !== 'held') return [];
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

/**
 * `unchecked` while a check runs; `not_checked` when none runs (a dry run failed: the rows wait for another). A per-row
 * kind's row Go takes is `ready`, `incomplete` or `already_there`; one a commit held in the Import inbox is `held`.
 */
type ReviewStatus =
	| 'unchecked'
	| 'not_checked'
	| 'ready'
	| 'incomplete'
	| 'already_there'
	| 'fix'
	| 'created'
	| 'held'
	| 'excluded';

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
	/** What Go said of a row it takes (a per-row kind) that no cell holds, as sentences: the fields it misses. */
	notes: string[];
	/** Each field's note (a per-row kind: what Go did with the value), as a sentence: the cell it marks. */
	fieldNotes: Record<string, string>;
	/** A commit answered it: it is never edited, left out or sent again. */
	landed: boolean;
}

/** The first error of each field of a row that needs a fix. */
function fieldErrorsOf<Row>(kind: ImportKind<Row>, verdict: RowVerdict): Record<string, string> {
	if (verdict.state !== 'fix' && verdict.state !== 'held') return {};
	const errors: Record<string, string> = {};
	for (const [field, codes] of Object.entries(verdict.errors)) {
		const cell = cellOf(kind, field);
		if (codes[0] && cell !== undefined) errors[cell] ??= errorCopy(kind, field, codes[0]);
	}
	return errors;
}

/** Every row of the import as Review shows it; `checking`: a dry run is running or queued. */
export function reviewRows<Row>(draft: DraftView<Row>, checking = true): ReviewRow[] {
	return draft.rows.map((row) => {
		const { verdict } = row;
		const status = statusOf(row, checking);
		const fix = status === 'fix' || status === 'held';
		return {
			index: row.index,
			rowLabel: `Row ${rowNumber(draft, row)}`,
			values: row.values,
			status,
			error: fix ? rowErrorText(draft.kind, verdict) : '',
			fieldErrors: fix ? fieldErrorsOf(draft.kind, verdict) : {},
			warnings: 'warnings' in verdict ? verdict.warnings : [],
			notes: takenNotes(draft.kind, verdict),
			fieldNotes: fieldNotesOf(draft.kind, verdict),
			landed: isLanded(verdict)
		};
	});
}

/** A row's Review status: how it lands (a commit's landing is final), or what holds it. */
function statusOf<Row>(row: DraftRow<Row>, checking: boolean): ReviewStatus {
	const { verdict } = row;
	if (verdict.state === 'created')
		return verdict.lands === 'already_there' ? 'already_there' : 'created';
	if (verdict.state === 'held') return 'held';
	if (row.excluded) return 'excluded';
	if (verdict.state === 'ready') return verdict.lands ?? 'ready';
	if (verdict.state === 'unchecked' && !checking) return 'not_checked';
	return verdict.state;
}

/** The rows each Review filter keeps: Ready, every row Go takes; Needs a fix, the rows to fix. */
const REVIEW_FILTERS: Record<'ready' | 'fix', readonly ReviewStatus[]> = {
	ready: ['ready', 'incomplete', 'already_there'],
	fix: ['fix']
};

/** Whether Review's `filter` keeps `row`. */
export function inReviewFilter(row: Pick<ReviewRow, 'status'>, filter: 'ready' | 'fix'): boolean {
	return REVIEW_FILTERS[filter].includes(row.status);
}

/** How each Review status reads in the Result column (the pill's options, one list for every row). */
export const REVIEW_STATUS_OPTIONS: ReadonlyArray<{
	value: ReviewStatus;
	label: string;
	variant: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}> = [
	{ value: 'unchecked', label: 'Checking', variant: 'info' },
	{ value: 'not_checked', label: 'Not checked', variant: 'neutral' },
	{ value: 'ready', label: 'Ready', variant: 'success' },
	{ value: 'incomplete', label: 'Incomplete', variant: 'warning' },
	{ value: 'already_there', label: 'Already there', variant: 'neutral' },
	{ value: 'fix', label: 'Needs a fix', variant: 'danger' },
	{ value: 'created', label: 'Imported', variant: 'success' },
	{ value: 'held', label: 'In the inbox', variant: 'warning' },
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

/** The text format each Review editor types with (its keyboard and tidy-up); plain text and tags have none. */
export const EDITOR_FORMAT: Readonly<Record<ImportField['editor'], TextFormat | undefined>> = {
	text: undefined,
	email: 'email',
	phone: 'phone',
	tags: undefined
};

/** A tags field's text ("MR, Area Manager") as its tags, and back. */
export const tags = {
	of: (text: string): string[] =>
		text
			.split(/[,;]/)
			.map((tag) => tag.trim())
			.filter(Boolean),
	text: (list: readonly string[]): string => list.join(', ')
};

/**
 * The GST % cells of the rows still to send (not left out, not landed), for Review's warning on rates the company has
 * not (`gst-rates.ts`): the filled cells of the column a per-row kind carries Go's GST rate in; none for a kind
 * without one.
 */
export function draftGstValues<Row>(draft: DraftView<Row>): string[] {
	const member = draft.kind.perRow?.cellOf[GST_FIELD];
	if (member === undefined) return [];
	return draft.rows
		.filter((row) => !row.excluded && !isLanded(row.verdict))
		.map((row) => (row.values[member] ?? '').trim())
		.filter(Boolean);
}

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

/** "The import stopped at part 3: <reason>. Rows before it were imported." */
export function stoppedText(chunk: number, reason: string): string {
	const sentence = /[.!?]$/.test(reason) ? reason : `${reason}.`;
	return `The import stopped at part ${formatCount(chunk)}: ${sentence} Rows before it were imported.`;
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

/** What a run did, row by row: the bulk contract's four states, left out by the person, and not imported. */
export interface DoneSummary {
	created: number;
	incomplete: number;
	alreadyThere: number;
	/** Held in the Import inbox (a per-row kind). */
	toFix: number;
	skipped: number;
	failed: number;
}

/**
 * The Done counts: created (a whole record), incomplete, already there, held to fix, left out by the person, and the
 * rest (not imported); they add up to every row. While a run is stopped, `refused` are the rows of the chunk that
 * stopped it: only they count as not imported (the rows not sent yet go on after the re-check).
 */
export function doneSummary<Row>(draft: DraftView<Row>, refused?: readonly number[]): DoneSummary {
	const summary: DoneSummary = {
		created: 0,
		incomplete: 0,
		alreadyThere: 0,
		toFix: 0,
		skipped: 0,
		failed: 0
	};
	for (const { verdict, excluded } of draft.rows) {
		if (verdict.state === 'created') {
			if (verdict.lands === 'incomplete') summary.incomplete++;
			else if (verdict.lands === 'already_there') summary.alreadyThere++;
			else summary.created++;
		} else if (verdict.state === 'held') summary.toFix++;
		else if (excluded) summary.skipped++;
		else summary.failed++;
	}
	if (refused) summary.failed = refused.length;
	return summary;
}

/** The rows a per-row kind's cards leave out: "3 rows left out · 2 rows not imported"; empty when none. */
export function rowsLeftText(summary: Pick<DoneSummary, 'skipped' | 'failed'>): string {
	return [
		summary.skipped > 0 ? `${rowsText(summary.skipped)} left out` : '',
		summary.failed > 0 ? `${rowsText(summary.failed)} not imported` : ''
	]
		.filter(Boolean)
		.join(' · ');
}

/** Done's cards: a strict kind's created, left out and not imported; a per-row kind's four states. */
const DONE_CARDS: Record<
	'strict' | 'perRow',
	ReadonlyArray<{ key: keyof DoneSummary; label: string }>
> = {
	strict: [
		{ key: 'created', label: 'Created' },
		{ key: 'skipped', label: 'Left out' },
		{ key: 'failed', label: 'Not imported' }
	],
	perRow: [
		{ key: 'created', label: 'Created' },
		{ key: 'incomplete', label: 'Incomplete' },
		{ key: 'alreadyThere', label: 'Already there' },
		{ key: 'toFix', label: 'To fix' }
	]
};

/** The cards Done shows for `kind`, each with its count. */
export function doneCards<Row>(
	kind: ImportKind<Row>,
	summary: DoneSummary
): Array<{ key: keyof DoneSummary; label: string; value: number }> {
	return DONE_CARDS[kind.perRow ? 'perRow' : 'strict'].map(({ key, label }) => ({
		key,
		label,
		value: summary[key]
	}));
}

/**
 * The rows not imported (never sent, or left out: a row held in the Import inbox is fixed there) as a CSV to fix and
 * import again: "Row" (the sheet row), the file's own columns as read, and
 * "Error" (every error of the row, `; ` between them).
 */
export function notImportedCsv<Row>(draft: DraftView<Row>): string {
	const rows = draft.rows
		.filter((row) => !isLanded(row.verdict))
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
		by: attributedTo(
			{ bySupport: entry.by_support, membershipId: entry.actor_membership_id },
			names
		),
		created: entry.created_count,
		failed: entry.failed_count,
		state: entry.status
	};
}
