/**
 * A whole workbook, in the worker: read (`parseBook`) and the result written back (`writeResult`), with the same
 * library and cell reading as one sheet (`read-sheet.ts`). Pure; the worker (`read-sheet.worker.ts`) is its only
 * importer, so SheetJS never joins a main-thread chunk.
 *
 * As the CLI reads one (`cmd/import-workbook/workbook/read.go`): an .xlsx only; the Read me's labels (column A) and
 * values (column B) as stored; each sheet asked for from its first row, the header (row 1, whatever it holds), with the
 * rows under it numbered as Excel shows them. A cell is its value with Excel's formatting undone, and nothing more; the
 * storage a warning names is marked (an error value, a formula with no stored value, a number where a leading zero may
 * have been lost), and so is a date or a TRUE/FALSE, whose undo depends on the column (`workbookRow`). Which sheets, headers and rows count is the main thread's (`book.ts`).
 */
import { read, utils, write, type CellObject, type WorkBook, type WorkSheet } from 'xlsx';
import { ERROR_VALUES, isDateFormat, startsWith, usedRange, valueOf, ZIP } from '../read-sheet.ts';
import { MAX_FILE_ROWS } from '../types.ts';
import type {
	BookReadFailure,
	CellMark,
	RawBook,
	RawRow,
	RawSheet,
	ResultSheet
} from './book-raw-cells.ts';

/** Every LeadKart workbook's Read me is a sheet of this name (`BookSpec.readme`, which the reader skips). */
const README = 'Read me';

const stored = (cell: CellObject | undefined): string =>
	cell?.v === undefined || cell.v === null ? '' : String(cell.v).trim();

/** What a warning says of how `cell` was stored, if anything. */
function markOf(cell: CellObject | undefined): CellMark | undefined {
	if (!cell) return undefined;
	// a formula that computes to empty text has a value and reads as blank, as Go reads it
	if (cell.f && cell.v === undefined) return 'formula';
	if (cell.t === 'e') return { error: cell.w ?? stored(cell) };
	if (cell.t === 'n') return cell.z && isDateFormat(String(cell.z)) ? 'date' : 'number';
	if (cell.t === 'd') return 'date';
	if (cell.t === 'b') return 'bool';
	const text = stored(cell);
	return cell.t === 's' && ERROR_VALUES.has(text.toUpperCase()) ? { error: text } : undefined;
}

function readMeOf(ws: WorkSheet | undefined): Record<string, string> | undefined {
	if (!ws) return undefined;
	const labels: Record<string, string> = {};
	const range = usedRange(ws);
	if (!range) return labels;
	for (let r = 0; r <= range.e.r; r++) {
		const label = stored(ws[utils.encode_cell({ r, c: 0 })] as CellObject | undefined);
		const value = ws[utils.encode_cell({ r, c: 1 })] as CellObject | undefined;
		if (label !== '' || value) labels[label] = stored(value);
	}
	return labels;
}

function sheetOf(name: string, ws: WorkSheet, date1904: boolean): RawSheet | 'too_many_rows' {
	const range = usedRange(ws);
	const merges = (ws['!merges'] ?? []).map((m) => utils.encode_range(m));
	if (!range) return { name, headers: [], rows: [], merges };
	const width = range.e.c + 1;
	const cellAt = (r: number, c: number) =>
		ws[utils.encode_cell({ r, c })] as CellObject | undefined;
	const headers = Array.from({ length: width }, (_, c) => stored(cellAt(0, c)));
	const rows: RawRow[] = [];
	for (let r = 1; r <= range.e.r; r++) {
		const cells: string[] = [];
		const marks: Record<number, CellMark> = {};
		for (let c = 0; c < width; c++) {
			const cell = cellAt(r, c);
			cells.push(valueOf(cell, date1904));
			const mark = markOf(cell);
			if (mark) marks[c] = mark;
		}
		const marked = Object.keys(marks).length > 0;
		if (!marked && cells.every((cell) => cell === '')) continue;
		rows.push(marked ? { number: r + 1, cells, marks } : { number: r + 1, cells });
		if (rows.length > MAX_FILE_ROWS) return 'too_many_rows';
	}
	return { name, headers, rows, merges };
}

/** The workbook in `bytes`: every sheet's name, the Read me's labels, and each of `names` it has, in file order. */
export function parseBook(bytes: ArrayBuffer, names: readonly string[]): RawBook | BookReadFailure {
	const data = new Uint8Array(bytes);
	if (!startsWith(data, ZIP)) return 'not_xlsx';
	let wb: WorkBook;
	try {
		// a formula's stored value only (never computed), and the number formats that say date or percent
		wb = read(data, { type: 'array', cellNF: true, cellFormula: true });
	} catch {
		return 'unreadable';
	}
	const date1904 = Boolean(wb.Workbook?.WBProps?.date1904);
	const sheets: RawSheet[] = [];
	for (const name of wb.SheetNames) {
		if (!names.includes(name)) continue;
		const ws = wb.Sheets[name];
		if (!ws) continue;
		const sheet = sheetOf(name, ws, date1904);
		if (sheet === 'too_many_rows') return sheet;
		sheets.push(sheet);
	}
	return { sheetNames: wb.SheetNames, readMe: readMeOf(wb.Sheets[README]), sheets };
}

/** The result workbook: each sheet, row by row, as .xlsx bytes. */
export function writeResult(sheets: readonly ResultSheet[]): ArrayBuffer {
	const wb = utils.book_new();
	for (const sheet of sheets)
		utils.book_append_sheet(wb, utils.aoa_to_sheet(sheet.rows), sheet.name);
	return write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}
