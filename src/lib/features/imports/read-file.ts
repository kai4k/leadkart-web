/**
 * Reads a picked spreadsheet off the main thread: the file's bytes go to a worker of their own (`read-sheet.worker.ts`,
 * which alone loads the parser), the table comes back, the worker ends. One worker per file. A file over
 * MAX_FILE_BYTES is not read at all (the upload refuses it first, with its own copy; this keeps a caller that skipped
 * that from loading it whole into memory).
 */
import { MAX_FILE_BYTES, type CellReading, type ReadFailure, type SourceTable } from './types.ts';

/** A file gave no table; `reason` says why (the upload step shows its copy). */
export class ReadFileError extends Error {
	readonly reason: ReadFailure;
	constructor(reason: ReadFailure) {
		super(`the file could not be read: ${reason}`);
		this.name = 'ReadFileError';
		this.reason = reason;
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
	signal?.throwIfAborted();
	if (file.size > MAX_FILE_BYTES) throw new ReadFileError('unreadable');
	let bytes: ArrayBuffer;
	try {
		bytes = await file.arrayBuffer();
	} catch {
		throw new ReadFileError('unreadable'); // the file went away or the browser may not read it
	}
	signal?.throwIfAborted(); // abandoned while the bytes were read
	const worker = new Worker(new URL('./read-sheet.worker.ts', import.meta.url), { type: 'module' });
	let abandon: (() => void) | undefined;
	try {
		return await new Promise<SourceTable>((resolve, reject) => {
			abandon = () => reject(signal?.reason);
			signal?.addEventListener('abort', abandon, { once: true });
			worker.onmessage = ({ data }: MessageEvent<SourceTable | ReadFailure>) =>
				typeof data === 'string' ? reject(new ReadFileError(data)) : resolve(data);
			worker.onerror = (event) => {
				event.preventDefault(); // handled here: not an uncaught error of the page
				reject(new ReadFileError('unreadable'));
			};
			worker.onmessageerror = () => reject(new ReadFileError('unreadable'));
			worker.postMessage({ bytes, cells }, [bytes]);
		});
	} finally {
		if (abandon) signal?.removeEventListener('abort', abandon);
		worker.terminate();
	}
}
