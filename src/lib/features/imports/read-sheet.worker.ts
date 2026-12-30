/**
 * The file reader's worker: one message in, one answer out. The file's bytes (transferred) and how to read its cells:
 * `parseWorkbook`'s table or the reason it gave none; the bytes and the sheets a whole workbook is read for:
 * `parseBook`'s workbook or the reason; a result workbook's sheets: its .xlsx bytes (transferred back). The page that
 * started it ends it (`read-file.ts`).
 */
import { parseBook, writeResult } from './book/book-file.ts';
import type { ResultSheet } from './book/book-raw-cells.ts';
import { parseWorkbook } from './read-sheet.ts';
import type { CellReading } from './types.ts';

type Ask =
	| { bytes: ArrayBuffer; cells: CellReading }
	| { bytes: ArrayBuffer; book: readonly string[] }
	| { result: readonly ResultSheet[] };

addEventListener('message', ({ data }: MessageEvent<Ask>) => {
	if ('result' in data) {
		const bytes = writeResult(data.result);
		postMessage(bytes, { transfer: [bytes] });
	} else if ('book' in data) postMessage(parseBook(data.bytes, data.book));
	else postMessage(parseWorkbook(data.bytes, data.cells));
});
