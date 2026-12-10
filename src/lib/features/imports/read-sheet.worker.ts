/**
 * The file reader's worker: one message in (the file's bytes, transferred, and how to read its cells), one answer out
 * (`parseWorkbook`'s table or the reason it gave none). The page that started it ends it (`read-file.ts`).
 */
import { parseWorkbook } from './read-sheet.ts';
import type { CellReading } from './types.ts';

addEventListener('message', (event: MessageEvent<{ bytes: ArrayBuffer; cells: CellReading }>) => {
	postMessage(parseWorkbook(event.data.bytes, event.data.cells));
});
