/**
 * A whole v1 workbook as the importer takes it (the CLI's reader, `cmd/import-workbook/workbook/read.go`, rule for
 * rule): the worker's read (`book-raw-cells.ts`) checked and mapped. Pure.
 *
 * - Version 1 only: the Read me's "Workbook version" must be 1; a workbook without a Read me, or of another version, is
 *   refused whole.
 * - The v1 sheets it has, in link order; any other sheet (the Read me aside) is ignored with a note.
 * - Each sheet by its exact headers (no Columns step): a required column missing (`sheetRequiredHeaders`) or a known
 *   column twice refuses that sheet; an unknown column is ignored with a warning, a repeat of one too.
 * - Each cell with Excel's formatting undone and nothing more (the worker; a typist's `₹`, grouping and case: the kind's
 *   `toRow`); a warning where a value may have been lost (an error value, a formula with no stored value, an HSN typed
 *   as a number) or looks wrong (a choice outside its list: Go decides). A row is a row when it has a member value.
 * - A sheet the person may not import is read (the result workbook lists it) and not sent.
 */
import { workbookRow, type StoredAs, type WorkbookRow } from '../workbook/workbook-kind.ts';
import {
	INFO_HEADERS,
	sheetRequiredHeaders,
	V1_BOOK,
	WORKBOOK_SHEETS,
	type BookLookupSpec,
	type BookFinish,
	type BookSheetSpec,
	type BookSpec,
	type FinishContext,
	type SheetColumn,
	type WorkbookKindKey,
	type WorkbookSheetKey
} from '../workbook/workbook-sheets.ts';
import type { CellMark, RawBook, RawRow, RawSheet } from './book-raw-cells.ts';

/** The sheets the worker reads for a book: its sheets in link order, then its lookups. */
export const bookSheetNames = (spec: BookSpec): string[] => [
	...spec.sheets.map((s) => s.sheet),
	...(spec.lookups ?? []).map((l) => l.sheet)
];

/** The v1 workbook's sheets, in link order. */
export const BOOK_SHEETS: readonly string[] = V1_BOOK.sheets.map((s) => s.sheet);

/** Why a workbook is refused whole: no Read me, no version on it, or another version. */
export type BookRefusal = 'no_read_me' | 'no_version' | 'no_sheets' | { version: string };

/** One row of a sheet: its number in the sheet, every column's value by header, the row sent, its warnings. */
interface BookRow {
	number: number;
	cells: Readonly<Record<string, string>>;
	row: WorkbookRow;
	warnings: readonly string[];
}

export interface BookSheet {
	key: WorkbookSheetKey;
	name: string;
	/** The sheet's headers in file order, once each, unknown ones included. */
	headers: readonly string[];
	rows: readonly BookRow[];
	/** The sheet's own warnings (its columns, its merged cells); a cell's are on its row. */
	warnings: readonly string[];
	/** Why the sheet is refused (the CLI's words); absent when it is read. */
	refused?: string;
	/** The kinds of the sheet the person may not import: a row they take is to fix here, and is not sent. */
	forbidden: readonly WorkbookKindKey[];
	/** The person may import none of the sheet's kinds: the sheet is not sent. */
	denied: boolean;
}

/** A lookup sheet as read: the headers its spec keeps, each row by header. Never sent. */
interface BookLookup {
	sheet: string;
	rows: readonly Readonly<Record<string, string>>[];
}

export interface Book {
	sheets: readonly BookSheet[];
	/** The book's lookup sheets (absent when its spec has none): read for what a sheet names, never sent. */
	lookups?: readonly BookLookup[];
	/** The workbook's own: sheets that are not v1, a cut-over date that does not read. */
	warnings: readonly string[];
}

const quote = (s: string) => JSON.stringify(s);

/** `A` for column 0, `AA` for 26. */
function columnName(index: number): string {
	let name = '';
	for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
		name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
	return name;
}

/** YYYY-MM-DD text or an Excel day number. */
const isCutOver = (value: string) =>
	/^\d{4}-\d{2}-\d{2}$/.test(value)
		? !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
		: Number.isFinite(Number(value)) && Number(value) > 0;

/** The warning on one member cell, as the CLI words it, or none. */
function cellWarning(column: SheetColumn, value: string, mark: CellMark | undefined): string {
	if (mark === 'formula')
		return 'a formula with no stored value reads as empty; importer columns hold values';
	if (typeof mark === 'object') return `the Excel error value ${mark.error} reads as empty`;
	if (mark === 'number')
		return column.member === 'hsn_code'
			? 'an Excel number: a leading zero may have been lost; type the HSN as text'
			: '';
	if (column.type !== 'choice' || value === '' || !column.choices) return '';
	const lower = value.toLowerCase();
	return column.choices.some((choice) => choice.toLowerCase() === lower)
		? ''
		: `${quote(value)} is not one of ${column.choices.join(', ')}; LeadKart decides`;
}

/** One v1 sheet: its headers by the rules, then its rows. */
function sheetOf(
	{ key, columns }: BookSheetSpec,
	raw: RawSheet,
	may: (kind: WorkbookKindKey) => boolean
): BookSheet {
	const sheet = WORKBOOK_SHEETS[key];
	const forbidden = sheet.kinds.map((route) => route.kind).filter((kind) => !may(kind));
	const byHeader = new Map(columns.map((column) => [column.header, column]));
	const known = (name: string) =>
		byHeader.has(name) || (INFO_HEADERS as readonly string[]).includes(name);

	const warnings: string[] = [];
	const refusals: string[] = [];
	const headers: string[] = [];
	// each column of the file: its header, or none (blank, or a repeat)
	const names: (string | undefined)[] = raw.headers.map((name) => {
		if (name === '') return undefined;
		if (headers.includes(name)) {
			if (known(name)) refusals.push(`the column ${quote(name)} appears twice`);
			else warnings.push(`${raw.name}: column ${quote(name)} appears twice: ignored`);
			return undefined;
		}
		headers.push(name);
		if (!known(name))
			warnings.push(`${raw.name}: column ${quote(name)} is not a v1 column: ignored`);
		return name;
	});
	const missing = sheetRequiredHeaders(sheet).filter((name) => !headers.includes(name));
	if (missing.length > 0)
		refusals.push(`the sheet has no ${missing.map(quote).join(' or ')} column`);
	for (const range of raw.merges) {
		const [start, end] = range.split(':');
		warnings.push(
			`${raw.name}: cells ${start}:${end ?? start} are merged: only ${start} holds the value, the others read as empty`
		);
	}

	const rowOf = ({ number, cells, marks }: RawRow): BookRow => {
		const values: Record<string, string> = {};
		const stored: Record<string, StoredAs> = {};
		const rowWarnings: string[] = [];
		names.forEach((name, i) => {
			const column = name === undefined ? undefined : byHeader.get(name);
			if (!column) return;
			values[column.member] = cells[i] ?? '';
			const mark = marks?.[i];
			if (mark === 'date' || mark === 'bool') stored[column.member] = mark;
			const warning = cellWarning(column, (cells[i] ?? '').trim(), marks?.[i]);
			if (warning) rowWarnings.push(`${raw.name}!${columnName(i)}${number}: ${warning}`);
		});
		// Go parses every value: a choice is sent as written
		const row = workbookRow(key, values, stored);
		const byName: Record<string, string> = {};
		names.forEach((name, i) => {
			if (name === undefined) return;
			const column = byHeader.get(name);
			byName[name] = column ? (row[column.member] ?? '') : (cells[i] ?? '').trim();
		});
		return { number, cells: byName, row, warnings: rowWarnings };
	};

	return {
		key,
		name: raw.name,
		headers,
		// a row of only unreadable cells has warnings and no value: kept, for the server to refuse
		rows: raw.rows
			.map(rowOf)
			.filter((row) => Object.keys(row.row).length > 0 || row.warnings.length > 0),
		warnings,
		...(refusals.length > 0 ? { refused: refusals.join('; ') } : {}),
		forbidden,
		denied: forbidden.length === sheet.kinds.length
	};
}

/** A lookup sheet: the headers its spec keeps, a row for each line that holds any of them. */
function lookupOf(spec: BookLookupSpec, raw: RawSheet): BookLookup {
	const columns = spec.columns.flatMap((header) => {
		const at = raw.headers.indexOf(header);
		return at < 0 ? [] : [{ header, at }];
	});
	const rows = raw.rows
		.map(({ cells }) =>
			Object.fromEntries(columns.map(({ header, at }) => [header, cells[at] ?? '']))
		)
		.filter((row) => Object.values(row).some((value) => value !== ''));
	return { sheet: spec.sheet, rows };
}

/** A sheet after its book's own last step (keys it makes, members a lookup gives); a refused sheet has none. */
function finished(
	sheet: BookSheet,
	finish: BookFinish | undefined,
	context: FinishContext
): BookSheet {
	if (!finish || sheet.refused) return sheet;
	const out = finish(sheet.rows, context);
	return {
		...sheet,
		rows: sheet.rows.map((row, i) => ({
			...row,
			row: out[i]?.row ?? row.row,
			warnings: out[i]?.warnings ?? row.warnings
		}))
	};
}

/**
 * The workbook `raw` by the rules of `spec` (the v1 workbook unless a book says otherwise); `may` says which kinds the
 * person may import. A lookup sheet of the spec is read and handed back in `lookups`, never as a sheet to send.
 */
export function readBook(
	raw: RawBook,
	may: (kind: WorkbookKindKey) => boolean,
	spec: BookSpec = V1_BOOK
): Book | { refused: BookRefusal } {
	if (!raw.readMe) return { refused: 'no_read_me' };
	const version = raw.readMe[spec.versionHeader] ?? '';
	if (version === '') return { refused: 'no_version' };
	if (Number(version) !== Number(spec.version)) return { refused: { version } };

	const known = [...bookSheetNames(spec), ...(spec.ignored ?? [])];
	const warnings = raw.sheetNames
		.filter((name) => name !== spec.readme && !known.includes(name))
		.map((name) => `sheet ${quote(name)} is not a v1 sheet: ignored`);
	const cutOver = spec.cutOverHeader ? (raw.readMe[spec.cutOverHeader] ?? '') : '';
	if (cutOver !== '' && !isCutOver(cutOver))
		warnings.push(`the cut-over date ${quote(cutOver)} is not a date (YYYY-MM-DD)`);

	const lookups = (spec.lookups ?? []).flatMap((lookup) => {
		const found = raw.sheets.find((sheet) => sheet.name === lookup.sheet);
		return found ? [lookupOf(lookup, found)] : [];
	});
	const context: FinishContext = {
		lookups: new Map(lookups.map((lookup) => [lookup.sheet, lookup.rows])),
		sheets: new Map()
	};
	const sheets = spec.sheets.flatMap((sheetSpec) => {
		const found = raw.sheets.find((sheet) => sheet.name === sheetSpec.sheet);
		if (!found) return [];
		const sheet = finished(sheetOf(sheetSpec, found, may), sheetSpec.finish, context);
		(context.sheets as Map<WorkbookSheetKey, BookRow[]>).set(sheet.key, [...sheet.rows]);
		return [sheet];
	});
	if (sheets.length === 0) return { refused: 'no_sheets' };
	return { sheets, warnings, ...(lookups.length > 0 ? { lookups } : {}) };
}
