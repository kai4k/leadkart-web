/**
 * What the whole-workbook import says: why a workbook is refused, what each sheet will do (Review), where each sheet
 * stands while the run goes and after it (running, Done), where Done sends the person next, and the result workbook.
 * Pure: a failure is put in words by the caller's `describe` (the API's error copy is not a view-model's import).
 */
import { formatCount } from '#lib/utils/format.ts';
import { MAX_CHUNK_BYTES, type ChunkTooLargeError } from '../import-chunking.ts';
import { GST_FIELD } from '../gst-rates.ts';
import { sheetNames } from '../import-refusal-reasons.ts';
import type { CreditImport } from '../workbook/workbook-land.ts';
import { heldLinks } from '../workbook/workbook-pages.ts';
import { WORKBOOK_SHEETS, type WorkbookSheetKey } from '../workbook/workbook-sheets.ts';
import { BOOK_SHEETS, type Book, type BookRefusal, type BookSheet } from './book.ts';
import type { SheetRun, SheetRunState } from './book-run.svelte.ts';
import type { BookReadFailure, ResultSheet } from './book-raw-cells.ts';
import { sendable } from './links.ts';
import { resultSheets } from './book-result-sheets.ts';

/** Why a file gave no workbook, as Upload says it. */
export const BOOK_READ_COPY: Record<BookReadFailure, string> = {
	not_xlsx: 'This is not an .xlsx workbook. Save it as .xlsx and try again.',
	unreadable: 'This workbook could not be read. Save it again as .xlsx and try again.',
	too_many_rows: 'A sheet has more than 20,000 rows. Split it into smaller workbooks.'
};

/** `sheets`: the sheets the book is read by (the v1 workbook's unless a book says otherwise). */
export function refusalText(refusal: BookRefusal, sheets: readonly string[] = BOOK_SHEETS): string {
	if (refusal === 'no_read_me')
		return 'This is not a LeadKart workbook: it has no "Read me" sheet.';
	if (refusal === 'no_version')
		return 'The Read me names no workbook version. This importer reads version 1.';
	if (refusal === 'no_sheets')
		return `This workbook has no LeadKart sheet. Each sheet keeps its name from the template: ${sheets.join(', ')}.`;
	return `This is a version ${refusal.version} workbook. This importer reads version 1.`;
}

const rowsText = (n: number) => `${formatCount(n)} ${n === 1 ? 'row' : 'rows'}`;
const denied = (key: WorkbookSheetKey) =>
	`Not imported: you can't import ${WORKBOOK_SHEETS[key].title}`;

/** Why a sheet is not sent, if it is not. */
function notSent(sheet: BookSheet): string | undefined {
	if (sheet.denied) return denied(sheet.key);
	if (sheet.refused) return `Refused: ${sheet.refused}`;
	if (sheet.rows.length === 0) return 'No rows';
	return undefined;
}

const warningsOf = (sheet: BookSheet) =>
	sheet.warnings.length + sheet.rows.reduce((n, row) => n + row.warnings.length, 0);

export interface ReviewSheet {
	key: WorkbookSheetKey;
	name: string;
	rows: number;
	warnings: number;
	action: string;
	/** The sheet's own notes (an unknown column, merged cells); a cell's are in the result workbook. */
	notes: readonly string[];
}

/** Review: each sheet, its rows read, its warnings, and what it will do. */
export function reviewSheets(sheets: readonly BookSheet[]): ReviewSheet[] {
	return sheets.map((sheet) => ({
		key: sheet.key,
		name: sheet.name,
		rows: sheet.rows.length,
		warnings: warningsOf(sheet),
		action: notSent(sheet) ?? `Imports ${rowsText(sheet.rows.length)}`,
		notes: sheet.warnings
	}));
}

/** Review's line above the table, and how many sheets Import sends (none: nothing to import). */
export function reviewSummary(
	fileName: string,
	sheets: readonly BookSheet[]
): { line: string; sending: number } {
	const of = sheets.length;
	const sending = sheets.filter(sendable).length;
	const line = `${fileName}: ${formatCount(sending)} of ${formatCount(of)} ${of === 1 ? 'sheet' : 'sheets'} to import, in the order they link to each other.`;
	return { line, sending };
}

/** The workbook's own notes, as Review lists them (a sheet that is not v1, a cut-over date that does not read). */
export function bookNotes(book: Book): string[] {
	return book.warnings.map((note) => note.replace(/^./, (first) => first.toUpperCase()));
}

/**
 * The filled GST % cells of the sheets Import sends, for Review's warning on rates the company has not (`gst-rates.ts`): each
 * row's member of the column that carries Go's GST rate (Products'); none of a sheet without one.
 */
export function bookGstValues(sheets: readonly BookSheet[]): string[] {
	return sheets.filter(sendable).flatMap((sheet) => {
		const member = sheetNames(WORKBOOK_SHEETS[sheet.key]).cellOf[GST_FIELD];
		return member === undefined
			? []
			: sheet.rows.map((row) => (row.row[member] ?? '').trim()).filter(Boolean);
	});
}

export interface RunSheet {
	key: WorkbookSheetKey;
	name: string;
	created: number;
	incomplete: number;
	alreadyThere: number;
	toFix: number;
	status: string;
}

const chunksText = ({ chunks, of }: SheetRun['sent']) =>
	`${formatCount(chunks)} of ${formatCount(of)} ${of === 1 ? 'part' : 'parts'}`;

/** How a failure reads; the caller passes the API's `describeError`. */
export type Describe = (error: unknown) => string;

/** The failures a sheet's status words itself, keyed by the error's name; any other is said by `describe`. */
const FAILED: ReadonlyMap<string, (run: SheetRun) => string> = new Map([
	[
		// a row too big for any request: its row in the sheet (the CLI's words)
		'ChunkTooLargeError',
		(run: SheetRun) => {
			const { index } = run.failure as ChunkTooLargeError;
			const row = run.sheet.rows[index]?.number ?? index + 2;
			return `Failed: row ${formatCount(row)} is over the ${formatCount(MAX_CHUNK_BYTES)} bytes one request may carry`;
		}
	],
	[
		// Go answered, but not in the contract: the same request would replay the same answer
		'SchemaError',
		() => "Failed: LeadKart's answer could not be read, and trying again would get the same answer"
	]
]);

const nameOf = (error: unknown): string =>
	typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';

/**
 * Why a sheet failed, in its own words for the failures `FAILED` names; a commit that failed part-way says its earlier
 * chunks landed and how to go on (a re-run answers them already there, as the CLI says).
 */
function failedText(run: SheetRun, describe: Describe): string {
	const own = FAILED.get(nameOf(run.failure));
	const text = own ? own(run) : `Failed: ${describe(run.failure)}`;
	return run.outcomes.some((o) => o !== undefined)
		? `${text}. The rows before it were imported: import the workbook again to go on (they show as already there).`
		: text;
}

/** Where a sheet stands, in words. */
const STATUS: Record<SheetRunState, (run: SheetRun, describe: Describe) => string> = {
	waiting: () => 'Waiting',
	// dry-run, waiting for its commit
	checked: () => 'Waiting',
	checking: (run) => `Checking: ${chunksText(run.sent)}`,
	importing: (run) => `Importing: ${chunksText(run.sent)}`,
	done: () => 'Imported',
	failed: failedText,
	stopped: (run) => `Not imported: ${run.stoppedBy ?? 'a sheet it links to'} was not imported`,
	skipped: (run) => notSent(run.sheet) ?? 'Not imported'
};

const statusOf = (run: SheetRun, describe: Describe): string => STATUS[run.state](run, describe);

/** While the run goes and after: each sheet's counts and where it stands. */
export function runSheets(runs: readonly SheetRun[], describe: Describe): RunSheet[] {
	return runs.map((run) => ({
		key: run.key,
		name: run.name,
		...run.counts,
		status: statusOf(run, describe)
	}));
}

/** Done's line when a sheet failed: unlike the CLI, which stops the whole run, the run stopped only its dependents. */
export function doneNote(runs: readonly SheetRun[]): string | undefined {
	return runs.some((run) => run.state === 'failed')
		? 'A sheet that failed stopped only the rows that name a record of it: everything else was imported.'
		: undefined;
}

/** Done's links: each app's Import inbox that holds rows to fix, then Complete your data when a record landed incomplete. */
export function doneLinks(runs: readonly SheetRun[]): Array<{ href: string; label: string }> {
	return heldLinks(
		runs.flatMap((run) => run.held),
		runs.some((run) => run.counts.incomplete > 0)
	);
}

/** Why a sheet the run did not land says so on every row of the result. */
function resultNote(run: SheetRun, describe: Describe): string | undefined {
	if (run.state === 'stopped' || run.state === 'failed' || run.sheet.denied)
		return statusOf(run, describe).replace(/^./, (first) => first.toLowerCase());
	return undefined;
}

/** The result workbook's sheets: every sheet as read, each row with what LeadKart made of it. */
export function bookResult(
	fileName: string,
	runs: readonly SheetRun[],
	describe: Describe
): ResultSheet[] {
	return resultSheets(
		fileName,
		runs.map((run) => {
			const note = resultNote(run, describe);
			return { sheet: run.sheet, outcomes: run.outcomes, ...(note ? { note } : {}) };
		})
	);
}

export function resultFileName(fileName: string): string {
	return `${fileName.replace(/\.[^.]*$/, '') || 'workbook'}-result.xlsx`;
}

/**
 * The credit imports a finished run holds: the open-bills sheet, once it landed, has its customers' bills as one import
 * and its suppliers' as another (each kind of a book sheet is its own import). A sheet that is not done holds none.
 */
export function bookCreditImports(sheets: readonly SheetRun[]): CreditImport[] {
	const bills = sheets.find((s) => s.key === 'open_bills' && s.state === 'done');
	return bills
		? [
				{ side: 'customer', importId: bills.importIdOf('opening_receivables') },
				{ side: 'supplier', importId: bills.importIdOf('opening_payables') }
			]
		: [];
}
