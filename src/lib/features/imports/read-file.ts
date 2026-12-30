/**
 * Reads a picked spreadsheet off the main thread: the file's bytes go to a worker of their own (`read-sheet.worker.ts`,
 * which alone loads the parser), the table comes back, the worker ends. One worker per file. A file over
 * MAX_FILE_BYTES is not read at all (the upload refuses it first, with its own copy; this keeps a caller that skipped
 * that from loading it whole into memory). A whole workbook (`readBookFile`) is read the same way, and its result
 * workbook written there too (`writeResultFile`), with the same library.
 */
import type { BookReadFailure, RawBook, ResultSheet } from './book/book-raw-cells.ts';
import { MAX_FILE_BYTES, type CellReading, type ReadFailure, type SourceTable } from './types.ts';

/** A file gave nothing; `reason` says why (the upload step shows its copy). */
export class ReadFileError<Reason extends string = ReadFailure> extends Error {
	readonly reason: Reason;
	constructor(reason: Reason) {
		super(`the file could not be read: ${reason}`);
		this.name = 'ReadFileError';
		this.reason = reason;
	}
}

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** The bytes of `file`, unless it is too big or the browser may not read it. */
async function bytesOf(file: File, signal?: AbortSignal): Promise<ArrayBuffer> {
	signal?.throwIfAborted();
	if (file.size > MAX_FILE_BYTES) throw new ReadFileError('unreadable');
	let bytes: ArrayBuffer;
	try {
		bytes = await file.arrayBuffer();
	} catch {
		throw new ReadFileError('unreadable'); // the file went away or the browser may not read it
	}
	signal?.throwIfAborted(); // abandoned while the bytes were read
	return bytes;
}

/**
 * One question to a worker of its own: `message` in (its buffers transferred), one answer out, the worker ended. A
 * string answer is the reason the worker gave nothing. `signal` abandons it: the worker ends and the promise rejects
 * with the signal's reason.
 */
async function ask<Answer, Reason extends string>(
	message: object,
	transfer: Transferable[],
	signal?: AbortSignal
): Promise<Answer> {
	const worker = new Worker(new URL('./read-sheet.worker.ts', import.meta.url), { type: 'module' });
	let abandon: (() => void) | undefined;
	try {
		return await new Promise<Answer>((resolve, reject) => {
			abandon = () => reject(signal?.reason);
			signal?.addEventListener('abort', abandon, { once: true });
			worker.onmessage = ({ data }: MessageEvent<Answer | Reason>) =>
				typeof data === 'string' ? reject(new ReadFileError(data)) : resolve(data);
			worker.onerror = (event) => {
				event.preventDefault(); // handled here: not an uncaught error of the page
				reject(new ReadFileError('unreadable'));
			};
			worker.onmessageerror = () => reject(new ReadFileError('unreadable'));
			worker.postMessage(message, transfer);
		});
	} finally {
		if (abandon) signal?.removeEventListener('abort', abandon);
		worker.terminate();
	}
}

/**
 * The table in `file`, its cells read as `cells` says. `signal` abandons the read (the person picked another file or
 * left): the worker ends and the promise rejects with the signal's reason.
 */
export async function readSpreadsheet(
	file: File,
	signal?: AbortSignal,
	cells: CellReading = 'shown'
): Promise<SourceTable> {
	const bytes = await bytesOf(file, signal);
	return ask<SourceTable, ReadFailure>({ bytes, cells }, [bytes], signal);
}

/** The whole workbook in `file` (an .xlsx): every sheet's name, its Read me, and the sheets `names` lists it has. */
export async function readBookFile(
	file: File,
	names: readonly string[],
	signal?: AbortSignal
): Promise<RawBook> {
	if (!/\.xlsx$/i.test(file.name)) throw new ReadFileError<BookReadFailure>('not_xlsx');
	const bytes = await bytesOf(file, signal);
	return ask<RawBook, BookReadFailure>({ bytes, book: names }, [bytes], signal);
}

/** The result workbook of `sheets`, written in the worker. */
export async function writeResultFile(sheets: readonly ResultSheet[]): Promise<Blob> {
	const bytes = await ask<ArrayBuffer, never>({ result: sheets }, []);
	return new Blob([bytes], { type: XLSX_TYPE });
}
