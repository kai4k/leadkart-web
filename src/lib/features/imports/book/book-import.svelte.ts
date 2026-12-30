/**
 * One whole-workbook import, file to Done: the picked workbook read in the worker (`readBookFile`) and taken by the
 * v1 rules (`readBook`; a refused workbook, or a file that gives none, stays on Upload and says why), Review, the run
 * (`createBookRun`: dry runs straight to the gateway, every commit through the one mutation made here), and the result
 * workbook (written in the worker).
 * Made where the page is set up: the mutation reads the page's query client.
 *
 * Where it differs from the CLI (`cmd/import-workbook`): the CLI stops the whole run at the first sheet Go refuses;
 * here a sheet that fails stops only the sheets whose rows link to it, the others land, and Done says so (`doneNote`).
 */
import { describeError } from '#lib/api/api-errors.ts';
import { readBookFile, ReadFileError, writeResultFile } from '../read-file.ts';
import { landRows } from '../workbook/api.ts';
import {
	kindRoute,
	V1_BOOK,
	type BookSpec,
	type WorkbookKindKey
} from '../workbook/workbook-sheets.ts';
import { bookSheetNames, readBook, type Book } from './book.ts';
import {
	createBookLanding,
	createBookRun,
	type BookRun,
	type LandChunk
} from './book-run.svelte.ts';
import type { BookReadFailure } from './book-raw-cells.ts';
import { BOOK_READ_COPY, bookResult, refusalText } from './view-models.ts';

type BookStep = 'upload' | 'review' | 'import' | 'done';

export interface BookImport {
	readonly step: BookStep;
	readonly fileName: string;
	/** The workbook as taken, from Review on. */
	readonly book: Book | undefined;
	/** Why the picked file gave no workbook (Upload says it). */
	readonly error: string | null;
	readonly run: BookRun | undefined;
	/** Reads `file` (another pick abandons the read before); a workbook taken opens Review. */
	load(file: File | null): Promise<void>;
	/** From Review: every sheet the person may import, dry runs then commits. */
	start(): Promise<void>;
	/** While offline: the chunk whose answer was lost, again. */
	retry(): Promise<void>;
	/** From Review: back to Upload, nothing kept. */
	back(): void;
	/** The result workbook: every sheet as read, each row with what LeadKart made of it. */
	result(): Promise<Blob>;
}

export function createBookImport(opts: {
	may: (kind: WorkbookKindKey) => boolean;
	/** The workbook it reads (the v1 workbook unless a page says otherwise). */
	spec?: BookSpec;
	/** One chunk to its kind's bulk endpoint (default: the kind's per-row gateway). */
	land?: LandChunk;
	read?: typeof readBookFile;
	write?: typeof writeResultFile;
}): BookImport {
	const {
		may,
		spec = V1_BOOK,
		land = (key, body, commandId) => landRows(kindRoute(key).path, body, commandId),
		read = readBookFile,
		write = writeResultFile
	} = opts;
	const landing = createBookLanding(land);
	let fileName = $state('');
	let book = $state.raw<Book>();
	let error = $state<string | null>(null);
	let run = $state.raw<BookRun>();
	let reading: AbortController | undefined;

	const step = $derived<BookStep>(
		run ? (run.state === 'done' ? 'done' : 'import') : book ? 'review' : 'upload'
	);

	return {
		get step() {
			return step;
		},
		get fileName() {
			return fileName;
		},
		get book() {
			return book;
		},
		get error() {
			return error;
		},
		get run() {
			return run;
		},

		async load(file) {
			reading?.abort();
			error = null;
			if (!file) return;
			const mine = new AbortController();
			reading = mine;
			try {
				const raw = await read(file, bookSheetNames(spec), mine.signal);
				const taken = readBook(raw, may, spec);
				if ('refused' in taken) {
					error = refusalText(
						taken.refused,
						spec.sheets.map((sheet) => sheet.sheet)
					);
					return;
				}
				fileName = file.name;
				book = taken;
			} catch (failure) {
				if (mine.signal.aborted) return; // another file was picked
				const reason =
					failure instanceof ReadFileError ? (failure.reason as BookReadFailure) : 'unreadable';
				error = BOOK_READ_COPY[reason] ?? BOOK_READ_COPY.unreadable;
			}
		},

		async start() {
			if (!book || run) return;
			run = createBookRun(book.sheets, fileName, landing);
			await run.start();
		},

		async retry() {
			await run?.retry();
		},

		back() {
			if (run) return;
			book = undefined;
			fileName = '';
		},

		result() {
			return write(bookResult(fileName, run?.sheets ?? [], describeError));
		}
	};
}
