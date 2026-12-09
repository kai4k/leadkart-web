/**
 * What the wizard shows of an import: the Review rows (named by their sheet row, "Row 7"), a row's error as a
 * sentence, the Done counts, the file of rows not imported, and a line of the import log. Pure.
 */
import { formatDateTime } from '#lib/utils/format.ts';
import { toCsv } from '#lib/utils/csv.ts';
import type { DraftRow, ImportKind, ImportLogEntry, RowVerdict, SourceTable } from './types.ts';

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

type ReviewStatus = 'unchecked' | 'ready' | 'fix' | 'created' | 'excluded';

export interface ReviewRow {
	index: number;
	rowLabel: string;
	values: Record<string, string>;
	status: ReviewStatus;
	/** The first error, as a sentence; empty unless the row needs a fix. */
	error: string;
	warnings: string[];
}

export function reviewRows<Row>(draft: DraftView<Row>): ReviewRow[] {
	return draft.rows.map((row) => {
		const { verdict } = row;
		const status: ReviewStatus =
			row.excluded && verdict.state !== 'created' ? 'excluded' : verdict.state;
		return {
			index: row.index,
			rowLabel: `Row ${rowNumber(draft, row)}`,
			values: row.values,
			status,
			error: status === 'fix' ? rowErrorText(draft.kind, verdict) : '',
			warnings: 'warnings' in verdict ? verdict.warnings : []
		};
	});
}

/**
 * The Done counts: created, joined (created, the person already had an account elsewhere), left out by the person,
 * and the rest (not imported). They add up to every row.
 */
export function doneSummary<Row>(draft: DraftView<Row>): {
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

const STATUS: Record<
	ImportLogEntry['status'],
	{ label: string; variant: 'success' | 'warning' | 'danger' }
> = {
	running: { label: 'Running', variant: 'warning' },
	done: { label: 'Done', variant: 'success' },
	stopped: { label: 'Stopped', variant: 'danger' }
};

export interface PastImportRow {
	id: string;
	when: string;
	datetime: string;
	file: string;
	by: string;
	created: number;
	failed: number;
	status: { label: string; variant: 'success' | 'warning' | 'danger' };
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
		status: STATUS[entry.status]
	};
}
