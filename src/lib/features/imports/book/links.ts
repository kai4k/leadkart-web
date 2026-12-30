/**
 * How a workbook's sheets link and are cut for the run (`workbook/links.ts` says how the kinds link, `workbook/workbook-plan.ts`
 * how a sheet is cut into requests): the sheets a sheet depends on, and what the person may import. Pure.
 */
import { LINKS } from '../workbook/links.ts';
import { planKinds, type PlanChunk } from '../workbook/workbook-plan.ts';
import { routeSheetRows } from '../workbook/workbook-route.ts';
import {
	SHEET_OF_KIND,
	WORKBOOK_SHEETS,
	type WorkbookKindKey,
	type WorkbookSheetKey
} from '../workbook/workbook-sheets.ts';
import type { BookSheet } from './book.ts';

/** A sheet's requests (`workbook/workbook-plan.ts`), the book's rows and kinds the person may import. */
export function planSheet(sheet: BookSheet, fileName: string): PlanChunk[] {
	return planKinds(
		WORKBOOK_SHEETS[sheet.key],
		sheet.rows.map((row) => row.row),
		fileName,
		(kind) => !sheet.forbidden.includes(kind)
	);
}

export type { PlanChunk };

export const sendable = (sheet: BookSheet) =>
	!sheet.refused && !sheet.denied && sheet.rows.length > 0;

/**
 * Each kind the sheet lands as, with the other sheets its rows name a key of (a product with no manufacturer key names no
 * supplier): a kind depends on the sheets of the kinds it links to (`LINKS`), not on what its own sheet's other kinds do.
 */
export function linkedKinds(sheet: BookSheet): Map<WorkbookKindKey, Set<WorkbookSheetKey>> {
	const kinds = new Map<WorkbookKindKey, Set<WorkbookSheetKey>>();
	const { legs } = routeSheetRows(
		WORKBOOK_SHEETS[sheet.key],
		sheet.rows.map((row) => row.row),
		(kind) => !sheet.forbidden.includes(kind)
	);
	for (const { route, rows } of legs) {
		const parents = new Set<WorkbookSheetKey>();
		for (const link of LINKS[route.kind] ?? [])
			if (rows.some(({ row }) => row[link.member])) parents.add(SHEET_OF_KIND[link.kind]);
		parents.delete(sheet.key);
		kinds.set(route.kind, parents);
	}
	return kinds;
}
