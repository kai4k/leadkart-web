/**
 * The shapes of a bulk import (plan 2): the table a file is read into and the fields a kind of import offers.
 */
import type { z } from 'zod';
import type {
	ImportKind,
	ImportLogEntry as ImportLogEntrySchema
} from '#lib/api/generated/contract/imports.ts';

/** What can be imported; Go's `ImportKind` is the list. */
export type ImportKindKey = z.infer<typeof ImportKind>;

/** One line of the company's import log (Go's `ImportLogEntry`): a file, who imported it, what it created. */
export type ImportLogEntry = z.output<typeof ImportLogEntrySchema>;

/** The first sheet of a file that holds anything: its header row and the rows under it, as text. */
export interface SourceTable {
	sheet: string;
	headers: string[];
	/** Every row padded to `headers.length`; cells trimmed; blank rows dropped. */
	rows: string[][];
	/** Parallel to `rows`: each row's number in the sheet as Excel shows it (1-based, the header row counted). */
	rowNumbers: number[];
}

/** Why a file gave no table: not a spreadsheet, nothing in it, or more rows than one import takes. */
export type ReadFailure = 'unreadable' | 'empty' | 'too_many_rows';

/** The most rows one file may hold (the header row not counted). */
export const MAX_FILE_ROWS = 20_000;
/** The largest file the upload accepts. */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** One field a kind of import fills, and the header names that suggest a column for it. */
export interface ImportField {
	key: string;
	label: string;
	required: boolean;
	aliases: readonly string[];
	editor: 'text' | 'email' | 'tags';
}
