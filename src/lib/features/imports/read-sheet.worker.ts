/**
 * The file reader's worker: one message of file bytes in (transferred), one answer out (`parseWorkbook`'s table or
 * the reason it gave none). The page that started it ends it (`read-file.ts`).
 */
import { parseWorkbook } from './read-sheet.ts';

addEventListener('message', (event: MessageEvent<ArrayBuffer>) => {
	postMessage(parseWorkbook(event.data));
});
