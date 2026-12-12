/**
 * How a workbook's sheets link and are cut for the run (`workbook/links.ts` says how the kinds link): each sheet's
 * rows go to the kinds that take them (`routeSheetRows`) and each kind's rows are cut into requests, measured at their
 * largest (every link and its own key assumed). From the links: the sheets a sheet depends on. Pure.
 */
import { chunkRows } from '../chunks.ts';
import { everyKey, LINKS } from '../workbook/links.ts';
import { routeSheetRows } from '../workbook/route.ts';
import {
	SHEET_OF_KIND,
	WORKBOOK_SHEETS,
	type SheetRow,
	type WorkbookKindKey,
	type WorkbookSheetKey
} from '../workbook/sheets.ts';
import type { BookSheet } from './book.ts';

/** One request of a sheet: the rows of one kind, as that kind carries them, and where each stands in the sheet (`at`). */
export interface PlanChunk {
	kind: WorkbookKindKey;
	at: readonly number[];
	rows: readonly SheetRow[];
	/** The kind's last request of the sheet: its import ends with it. */
	last: boolean;
}

/**
 * A sheet's requests, kind by kind in the order the sheet lands them: each kind's rows cut at most 500 to a request and
 * under Go's body limit (`chunkRows`). Rows no kind takes are not sent.
 */
export function planSheet(sheet: BookSheet, fileName: string): PlanChunk[] {
	const { legs } = routeSheetRows(
		WORKBOOK_SHEETS[sheet.key],
		sheet.rows.map((row) => row.row)
	);
	return legs.flatMap(({ route, rows }) => {
		const encode = (part: typeof rows) =>
			JSON.stringify({
				dry_run: true,
				import_id: crypto.randomUUID(),
				file_name: fileName,
				last_chunk: false,
				assume_keys: everyKey(
					route.kind,
					part.map((r) => r.row)
				),
				rows: part.map((r) => r.row)
			});
		const parts = chunkRows(rows, encode);
		return parts.map((part, n) => ({
			kind: route.kind,
			at: part.map((r) => r.at),
			rows: part.map((r) => r.row),
			last: n === parts.length - 1
		}));
	});
}

export const sendable = (sheet: BookSheet) =>
	!sheet.refused && !sheet.denied && sheet.rows.length > 0;

/** The other sheets a sheet's rows name a key of (a product with no manufacturer key names no supplier). */
export function linkedSheets(sheet: BookSheet): Set<WorkbookSheetKey> {
	const sheets = new Set<WorkbookSheetKey>();
	const { legs } = routeSheetRows(
		WORKBOOK_SHEETS[sheet.key],
		sheet.rows.map((row) => row.row)
	);
	for (const { route, rows } of legs)
		for (const link of LINKS[route.kind] ?? [])
			if (rows.some(({ row }) => row[link.member])) sheets.add(SHEET_OF_KIND[link.kind]);
	sheets.delete(sheet.key);
	return sheets;
}
