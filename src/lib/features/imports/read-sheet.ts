/**
 * The file reader: bytes of an .xlsx, .xls (BIFF8) or .csv file → the table they hold. Pure; runs in the worker
 * (`read-sheet.worker.ts` is its only importer, so SheetJS never joins a main-thread chunk).
 *
 * A text file (no zip or OLE signature) is decoded here, not by SheetJS: UTF-8 (a BOM is dropped) or, when it is not
 * valid UTF-8, Windows-1252 (Excel's "CSV" on Windows). SheetJS alone would read a UTF-8 CSV without a BOM as Latin-1.
 * Its cells are kept as written (`raw`): no number or date guessing, so `0987654321` keeps its zero.
 */
import { read, utils, type WorkBook } from 'xlsx';
import { MAX_FILE_ROWS, type ReadFailure, type SourceTable } from './types.ts';

const ZIP = [0x50, 0x4b, 0x03, 0x04]; // .xlsx, .ods
const OLE = [0xd0, 0xcf, 0x11, 0xe0]; // .xls (BIFF8)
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
		if (startsWith(bytes, ZIP) || startsWith(bytes, OLE)) return read(bytes, { type: 'array' });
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

export function parseWorkbook(bytes: ArrayBuffer): SourceTable | ReadFailure {
	const wb = workbookOf(bytes);
	if (!wb) return 'unreadable';
	for (const sheet of wb.SheetNames) {
		const cells = utils
			.sheet_to_json<unknown[]>(wb.Sheets[sheet], {
				header: 1,
				raw: false,
				defval: '',
				blankrows: false
			})
			.map((row) => row.map((cell) => String(cell ?? '').trim()))
			.filter((row) => !isBlank(row));
		if (cells.length === 0) continue;
		const [header, ...rows] = cells;
		if (rows.length > MAX_FILE_ROWS) return 'too_many_rows';
		const width = Math.max(...cells.map((row) => row.findLastIndex((cell) => cell !== '') + 1));
		const pad = (row: readonly string[]) => Array.from({ length: width }, (_, i) => row[i] ?? '');
		return { sheet, headers: nameHeaders(pad(header)), rows: rows.map(pad) };
	}
	return 'empty';
}
