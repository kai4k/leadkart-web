/**
 * How a sheet's rows are cut into requests, once, for every run that lands a sheet: the whole-workbook run and the
 * single-sheet wizard's commit. Each kind that takes rows gets its own requests (an import ends with its own last
 * request), in the order the sheet lands its kinds, each kind's rows cut at most 500 to a request and under Go's body
 * limit (`chunkRows`), measured at their largest (every link and its own key assumed, and every value a row took on
 * its dry run carried back, at most 500 a request: lane DR, `import-taken-values.ts`). Pure.
 */
import { chunkRows } from '../import-chunking.ts';
import {
	assumeTakenOf,
	claimsOf,
	MAX_ASSUME_TAKEN,
	type RowTakes
} from '../import-taken-values.ts';
import { everyKey } from './links.ts';
import { routeSheetRows, type MayImport } from './workbook-route.ts';
import type { SheetRow, WorkbookKindKey, WorkbookSheet } from './workbook-sheets.ts';

/** One request of a sheet: the rows of one kind, as that kind carries them, and where each stands in the sheet (`at`). */
export interface PlanChunk {
	kind: WorkbookKindKey;
	at: readonly number[];
	rows: readonly SheetRow[];
	/** The kind's last request of the sheet: its import ends with it. */
	last: boolean;
}

/**
 * `rows` of `sheet` as requests, kind by kind. Rows no kind takes, or that `may` refuses, are not sent. `takes` (by
 * row) is what each row took on its dry run, when it was dry-run: a commit may carry it back.
 */
export function planKinds(
	sheet: WorkbookSheet,
	rows: readonly SheetRow[],
	fileName: string,
	may?: MayImport,
	takes: readonly (RowTakes | undefined)[] = []
): PlanChunk[] {
	const { legs } = routeSheetRows(sheet, rows, may);
	return legs.flatMap(({ route, rows: taken }) => {
		// what a request of the kind may carry back: each value its rows took, the kind's own
		const carried = (part: typeof taken) =>
			assumeTakenOf(route.kind, Object.fromEntries(claimsOf(part.map((r) => takes[r.at]))));
		const encode = (part: typeof taken) =>
			JSON.stringify({
				dry_run: true,
				import_id: crypto.randomUUID(),
				file_name: fileName,
				last_chunk: false,
				assume_keys: everyKey(
					route.kind,
					part.map((r) => r.row)
				),
				assume_taken: carried(part),
				rows: part.map((r) => r.row)
			});
		const parts = chunkRows(taken, encode, {
			valuesOf: (r) => Object.keys(carried([r]) ?? {}).length,
			maxValues: MAX_ASSUME_TAKEN
		});
		return parts.map((part, n) => ({
			kind: route.kind,
			at: part.map((r) => r.at),
			rows: part.map((r) => r.row),
			last: n === parts.length - 1
		}));
	});
}
