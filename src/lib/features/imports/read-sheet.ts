/**
 * The file reader: bytes of an .xlsx, .xls (BIFF2-8) or .csv file → the table they hold. Pure; runs in the worker
 * (`read-sheet.worker.ts` and the whole-workbook reader it runs, `book/book-file.ts`, are its only importers, so SheetJS
 * never joins a main-thread chunk).
 *
 * A text file (no zip, OLE or BIFF signature) is decoded here, not by SheetJS: UTF-8 (a BOM is dropped) or, when it is not
 * valid UTF-8, Windows-1252 (Excel's "CSV" on Windows). SheetJS alone would read a UTF-8 CSV without a BOM as Latin-1.
 * Its cells are kept as written (`raw`): no number or date guessing, so `0987654321` keeps its zero.
 *
 * A spreadsheet's cells are read as Excel shows them, or as their values (`CellReading`): the workbook kinds undo
 * Excel's formatting only, by the CLI's rules (`cmd/import-workbook/workbook/normalise.go`), whatever the column.
 */
import { read, SSF, utils, type CellObject, type Range, type WorkBook, type WorkSheet } from 'xlsx';
import { MAX_FILE_ROWS, type CellReading, type ReadFailure, type SourceTable } from './types.ts';

export const ZIP = [0x50, 0x4b, 0x03, 0x04]; // .xlsx, .ods
const OLE = [0xd0, 0xcf, 0x11, 0xe0]; // .xls (BIFF5-8, Excel 95 and later)
/** The BOF record that opens a bare BIFF2, BIFF3 or BIFF4 .xls (Excel 2-4, older exports). */
const BIFF = [
	[0x09, 0x00],
	[0x09, 0x02],
	[0x09, 0x04]
];
/** The control bytes a text file may hold: TAB, LF, FF, CR and the DOS end-of-file mark. Any other one is binary. */
const TEXT_CONTROLS = new Set([0x09, 0x0a, 0x0c, 0x0d, 0x1a]);

export function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
	return signature.every((b, i) => bytes[i] === b);
}

const isBinary = (bytes: Uint8Array) => bytes.some((b) => b < 0x20 && !TEXT_CONTROLS.has(b));

/** UTF-8 (a BOM dropped) or, when the bytes are not valid UTF-8, Windows-1252. */
function decodeText(bytes: Uint8Array): string {
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		return new TextDecoder('windows-1252').decode(bytes);
	}
}

function workbookOf(buffer: ArrayBuffer, cells: CellReading): WorkBook | undefined {
	const bytes = new Uint8Array(buffer);
	try {
		// the number formats are read only when a cell's value is wanted (a date, a percent)
		if ([ZIP, OLE, ...BIFF].some((signature) => startsWith(bytes, signature)))
			return read(bytes, { type: 'array', cellNF: cells === 'values' });
		if (isBinary(bytes)) return undefined;
		return read(decodeText(bytes), { type: 'string', raw: true });
	} catch {
		return undefined;
	}
}

const isBlank = (row: readonly string[]) => row.every((cell) => cell === '');

/** `Column 3` for a blank header; `Email (2)` for the second `Email` (case-insensitive). */
function nameHeaders(raw: readonly string[]): string[] {
	const taken = new Set<string>();
	return raw.map((cell, i) => {
		const base = cell || `Column ${i + 1}`;
		let name = base;
		for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} (${n})`;
		taken.add(name.toLowerCase());
		return name;
	});
}

/**
 * The cells that hold a value, as a range. Not the sheet's own `!ref`: Excel's often reaches far past the data (a
 * formatted column runs to row 1,048,576), and a value-less cell is not data.
 */
export function usedRange(ws: WorkSheet): Range | undefined {
	let used: Range | undefined;
	for (const [address, cell] of Object.entries(ws)) {
		if (address.startsWith('!')) continue;
		const value: unknown = (cell as { v?: unknown }).v;
		if (value === undefined || value === null || String(value).trim() === '') continue;
		const { r, c } = utils.decode_cell(address);
		if (!used) used = { s: { r, c }, e: { r, c } };
		used.s.r = Math.min(used.s.r, r);
		used.s.c = Math.min(used.s.c, c);
		used.e.r = Math.max(used.e.r, r);
		used.e.c = Math.max(used.e.c, c);
	}
	return used;
}

/** A row of the sheet, trimmed, with its number as Excel shows it (1-based, the header row counted). */
interface SheetRow {
	cells: string[];
	number: number;
}

/** Excel's error values: each reads as empty. */
export const ERROR_VALUES = new Set([
	'#N/A',
	'#REF!',
	'#VALUE!',
	'#DIV/0!',
	'#NAME?',
	'#NUM!',
	'#NULL!'
]);
const SIGNIFICANT_DIGITS = 15;

/** A number format without its quoted text, bracketed parts and escapes, lower case: what says date or percent. */
function formatCode(code: string): string {
	return code
		.toLowerCase()
		.replace(/\\./g, '')
		.replace(/"[^"]*"/g, '')
		.replace(/\[[^\]]*\]/g, '');
}

/** A date format: a day or a year, or a month without hours or seconds (`mm` alone is a month, `h:mm` a minute). */
export function isDateFormat(code: string): boolean {
	const plain = formatCode(code);
	return /[dy]/.test(plain) || (plain.includes('m') && !/[hs]/.test(plain));
}

/** A number as Excel shows it unformatted: 15 significant digits, no grouping, no exponent, never `-0`. */
function digits(value: number): string {
	const rounded = Number(value.toPrecision(SIGNIFICANT_DIGITS)) || 0;
	return rounded.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 });
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** A date cell's text: its day, and ` HH:MM` when its format shows a time and the cell holds one (a follow-up's moment). */
function dateText(
	year: number,
	month: number,
	day: number,
	hour: number,
	minute: number,
	code?: string
) {
	const date = `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
	const shown = code !== undefined && /[hs]/.test(formatCode(code));
	return shown && (hour > 0 || minute > 0) ? `${date} ${pad(hour)}:${pad(minute)}` : date;
}

/** A cell's value with Excel's formatting undone (`CellReading` `values`). */
export function valueOf(cell: CellObject | undefined, date1904: boolean): string {
	if (!cell || cell.v === undefined || cell.v === null || cell.t === 'e' || cell.t === 'z')
		return '';
	if (cell.t === 'b') return cell.v ? 'TRUE' : 'FALSE';
	// SheetJS gives a date cell as the day's UTC midnight: its day is read in UTC (the local day is a day early west of
	// Greenwich)
	if (cell.t === 'd' && cell.v instanceof Date) {
		const day = cell.v;
		return dateText(
			day.getUTCFullYear(),
			day.getUTCMonth() + 1,
			day.getUTCDate(),
			day.getUTCHours(),
			day.getUTCMinutes(),
			cell.z === undefined ? undefined : String(cell.z)
		);
	}
	if (cell.t === 'n' && typeof cell.v === 'number') {
		if (cell.z && isDateFormat(String(cell.z))) {
			const date = SSF.parse_date_code(cell.v, { date1904 });
			if (date) return dateText(date.y, date.m, date.d, date.H, date.M, String(cell.z));
		}
		return digits(cell.z && formatCode(String(cell.z)).includes('%') ? cell.v * 100 : cell.v);
	}
	const text = String(cell.v).trim();
	return ERROR_VALUES.has(text.toUpperCase()) ? '' : text;
}

/** A cell holding something `valueOf` cannot read: an Excel error, or a formula with no stored value. */
const isUnreadable = (cell: CellObject | undefined): boolean =>
	cell !== undefined &&
	(cell.t === 'e' ||
		(cell.f !== undefined && cell.v === undefined) ||
		ERROR_VALUES.has(String(cell.v).trim().toUpperCase()));

/** Every row of `range`, each cell read as its value. */
function valueRows(ws: WorkSheet, range: Range, date1904: boolean): string[][] {
	const rows: string[][] = [];
	for (let r = range.s.r; r <= range.e.r; r++) {
		const row: string[] = [];
		for (let c = range.s.c; c <= range.e.c; c++)
			row.push(valueOf(ws[utils.encode_cell({ r, c })] as CellObject | undefined, date1904));
		rows.push(row);
	}
	return rows;
}

function rowsOf(ws: WorkSheet, cells: CellReading, date1904: boolean): SheetRow[] {
	const range = usedRange(ws);
	if (!range) return [];
	if (cells === 'values')
		// a row of only unreadable cells is kept, so it ends as refused with a reason
		return valueRows(ws, range, date1904)
			.map((row, i) => ({ cells: row, number: range.s.r + i + 1 }))
			.filter(
				(row) =>
					!isBlank(row.cells) ||
					row.cells.some((_, c) =>
						isUnreadable(
							ws[utils.encode_cell({ r: row.number - 1, c: range.s.c + c })] as
								CellObject | undefined
						)
					)
			);
	// every row of the range, the blank ones too (dropped below), so a row's place gives its number
	return utils
		.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: '', blankrows: true, range })
		.map((row, i) => ({
			cells: row.map((cell) => String(cell ?? '').trim()),
			number: range.s.r + i + 1
		}))
		.filter((row) => !isBlank(row.cells));
}

export function parseWorkbook(
	bytes: ArrayBuffer,
	cells: CellReading = 'shown'
): SourceTable | ReadFailure {
	const wb = workbookOf(bytes, cells);
	if (!wb) return 'unreadable';
	const date1904 = Boolean(wb.Workbook?.WBProps?.date1904);
	for (const sheet of wb.SheetNames) {
		const all = rowsOf(wb.Sheets[sheet], cells, date1904);
		// unreadable cells above the header are no header: it is the first row that reads
		const top = all.findIndex((row) => !isBlank(row.cells));
		if (top < 0) continue;
		const [header, ...rows] = all.slice(top);
		if (rows.length > MAX_FILE_ROWS) return 'too_many_rows';
		const width = Math.max(...all.map((row) => row.cells.findLastIndex((cell) => cell !== '') + 1));
		const pad = (row: SheetRow) => Array.from({ length: width }, (_, i) => row.cells[i] ?? '');
		return {
			sheet,
			headers: nameHeaders(pad(header)),
			rows: rows.map(pad),
			rowNumbers: rows.map((row) => row.number)
		};
	}
	return 'empty';
}
