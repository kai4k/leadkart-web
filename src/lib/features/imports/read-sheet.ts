/**
 * The file reader: bytes of an .xlsx, .xls (BIFF2-8) or .csv file → the table they hold. Pure; runs in the worker
 * (`read-sheet.worker.ts` is its only importer, so SheetJS never joins a main-thread chunk).
 *
 * A text file (no zip, OLE or BIFF signature) is decoded here, not by SheetJS: UTF-8 (a BOM is dropped) or, when it is not
 * valid UTF-8, Windows-1252 (Excel's "CSV" on Windows). SheetJS alone would read a UTF-8 CSV without a BOM as Latin-1.
 * Its cells are kept as written (`raw`): no number or date guessing, so `0987654321` keeps its zero.
 */
import { read, utils, type Range, type WorkBook, type WorkSheet } from 'xlsx';
import { MAX_FILE_ROWS, type ReadFailure, type SourceTable } from './types.ts';

const ZIP = [0x50, 0x4b, 0x03, 0x04]; // .xlsx, .ods
const OLE = [0xd0, 0xcf, 0x11, 0xe0]; // .xls (BIFF5-8, Excel 95 and later)
/** The BOF record that opens a bare BIFF2, BIFF3 or BIFF4 .xls (Excel 2-4, older exports). */
const BIFF = [
	[0x09, 0x00],
	[0x09, 0x02],
	[0x09, 0x04]
];
/** The control bytes a text file may hold: TAB, LF, FF, CR and the DOS end-of-file mark. Any other one is binary. */
const TEXT_CONTROLS = new Set([0x09, 0x0a, 0x0c, 0x0d, 0x1a]);

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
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

function workbookOf(buffer: ArrayBuffer): WorkBook | undefined {
	const bytes = new Uint8Array(buffer);
	try {
		if ([ZIP, OLE, ...BIFF].some((signature) => startsWith(bytes, signature)))
			return read(bytes, { type: 'array' });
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
function usedRange(ws: WorkSheet): Range | undefined {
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

function rowsOf(ws: WorkSheet): SheetRow[] {
	const range = usedRange(ws);
	if (!range) return [];
	// every row of the range, the blank ones too (dropped below), so a row's place gives its number
	return utils
		.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: '', blankrows: true, range })
		.map((row, i) => ({
			cells: row.map((cell) => String(cell ?? '').trim()),
			number: range.s.r + i + 1
		}))
		.filter((row) => !isBlank(row.cells));
}

export function parseWorkbook(bytes: ArrayBuffer): SourceTable | ReadFailure {
	const wb = workbookOf(bytes);
	if (!wb) return 'unreadable';
	for (const sheet of wb.SheetNames) {
		const all = rowsOf(wb.Sheets[sheet]);
		if (all.length === 0) continue;
		const [header, ...rows] = all;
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
