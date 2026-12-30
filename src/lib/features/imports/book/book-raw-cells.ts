/**
 * What the worker reads out of a whole workbook (`book-file.ts`) and what it writes back (the result workbook): plain
 * data across the worker boundary. The v1 rules are the main thread's (`book.ts`).
 */
import type { StoredAs } from '../workbook/workbook-kind.ts';

/**
 * How a cell was stored, where it matters: to a warning (an Excel error value, a formula with no stored value, a
 * number), or to the undo (a date, a TRUE/FALSE: `workbookRow`).
 */
export type CellMark = { error: string } | 'formula' | 'number' | StoredAs;

/** One row under a sheet's header: its number in the sheet (the header is row 1), each cell's value, its marks. */
export interface RawRow {
	number: number;
	/** Each cell's value with Excel's formatting undone (`read-sheet.ts` `valueOf`), by column. */
	cells: string[];
	/** By column: the cells whose storage a warning names. */
	marks?: Record<number, CellMark>;
}

/** One sheet asked for: its first row as written (trimmed; blank and repeated headers kept), its rows, its merges. */
export interface RawSheet {
	name: string;
	headers: string[];
	rows: RawRow[];
	/** Each merged range, `A2:B2`. */
	merges: string[];
}

/** A workbook as read: every sheet's name, the Read me's labels (none without one) and the sheets asked for. */
export interface RawBook {
	sheetNames: string[];
	/** Read me's column A label → column B value, trimmed. */
	readMe?: Record<string, string>;
	sheets: RawSheet[];
}

/** Why a workbook gave nothing: not an .xlsx, an .xlsx that does not open, or a sheet over the row limit. */
export type BookReadFailure = 'not_xlsx' | 'unreadable' | 'too_many_rows';

/** One sheet of the result workbook, row by row (its title, its header, its rows). */
export interface ResultSheet {
	name: string;
	rows: (string | number)[][];
}
