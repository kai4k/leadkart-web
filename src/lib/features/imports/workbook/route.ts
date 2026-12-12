/**
 * How a sheet's rows reach Go as kinds (docs/import/workbook-v1.md, "How sheets land"): each row goes to every kind of
 * its sheet that takes it, as that kind's row (`routeSheetRows`), and what the kinds answered of one row is one answer
 * (`mergeLanded`). The whole-workbook run and the single-sheet wizard both land a sheet through these. Pure.
 */
import type { LandedRow } from './api.ts';
import {
	routeCarries,
	type KindRoute,
	type SheetRow,
	type Unrouted,
	type WorkbookKindKey,
	type WorkbookSheet
} from './sheets.ts';

/** Whether the person may import a kind (its owning module's import permission). */
export type MayImport = (kind: WorkbookKindKey) => boolean;

const MAY_ALL: MayImport = () => true;

/** One row of a kind's request: the row as that kind carries it, and where it stands in the rows routed (`at`). */
interface RoutedRow {
	at: number;
	row: SheetRow;
}

/** The rows one kind takes, in the order given. */
interface Leg {
	route: KindRoute;
	rows: RoutedRow[];
}

export interface Routed {
	/** The kinds that take at least one row, in the order the sheet lands them. */
	legs: Leg[];
	/** The rows no kind takes: still to fix, and why (they are never sent). */
	unrouted: { at: number; reason: Unrouted }[];
}

/**
 * The member a row carries (never sent: a kind's row drops members it does not know) naming the kinds that have answered
 * it already, commas apart. A kind in it is not sent the row again.
 */
const ANSWERED = 'answered';

/** `row` as the draft row's kind sends it: with the kinds that answered it named. */
export function withAnswered(row: SheetRow, answered: readonly string[] | undefined): SheetRow {
	return answered?.length ? { ...row, [ANSWERED]: answered.join(',') } : row;
}

/** Whether `kind` is one of those that answered `row`. */
const isAnswered = (row: SheetRow, kind: string): boolean =>
	(row[ANSWERED] ?? '').split(',').includes(kind);

/** The kinds of `sheet` that take `row` and have not answered it. */
export function pendingRoutes(sheet: WorkbookSheet, row: SheetRow): KindRoute[] {
	return sheet.kinds.filter(
		(route) => (route.accepts?.(row) ?? true) && !isAnswered(row, route.kind)
	);
}

/** A row as `route`'s kind carries it: the sheet's members the kind knows (Go refuses any other). */
const projected = (route: KindRoute, row: SheetRow): SheetRow =>
	Object.fromEntries(Object.entries(row).filter(([member]) => routeCarries(route, member)));

/**
 * Why `row` is not sent: no kind of the sheet takes it, or one that takes it is a kind `may` refuses (a customer whose
 * account the person may not import would land with no account: the row is to fix whole). None: it is sent.
 */
export function rowFault(
	sheet: WorkbookSheet,
	row: SheetRow,
	may: MayImport = MAY_ALL
): Unrouted | undefined {
	const taken = sheet.kinds.filter((route) => route.accepts?.(row) ?? true);
	if (taken.length === 0) return sheet.unrouted?.(row);
	return taken.every((route) => may(route.kind)) ? undefined : { field: '', code: 'not_permitted' };
}

/** Each of `rows` to the kinds of `sheet` that take it; a row that is not sent is named with the reason (`rowFault`). */
export function routeSheetRows(
	sheet: WorkbookSheet,
	rows: readonly SheetRow[],
	may: MayImport = MAY_ALL
): Routed {
	const legs: Leg[] = sheet.kinds.map((route) => ({ route, rows: [] }));
	const unrouted: Routed['unrouted'] = [];
	rows.forEach((row, at) => {
		const reason = rowFault(sheet, row, may);
		if (reason) {
			unrouted.push({ at, reason });
			return;
		}
		for (const route of pendingRoutes(sheet, row))
			legs.find((leg) => leg.route === route)?.rows.push({ at, row: projected(route, row) });
	});
	return { legs: legs.filter((leg) => leg.rows.length > 0), unrouted };
}

/** The place in the sheet's kinds of the first that takes `row`; -1 when none does. */
export const legOf = (sheet: WorkbookSheet, row: SheetRow): number =>
	sheet.kinds.findIndex((route) => route.accepts?.(row) ?? true);

/** How bad each state is: the worst of a row's states is its state. */
const WORSE: Readonly<Record<LandedRow['state'], number>> = {
	already_there: 0,
	created: 1,
	incomplete: 2,
	to_fix: 3
};

const joined = <T>(a: readonly T[] | undefined, b: readonly T[] | undefined): T[] | undefined => {
	const all = [...(a ?? []), ...(b ?? [])];
	const seen = new Set<string>();
	const once = all.filter((item) => {
		const key = JSON.stringify(item);
		return seen.has(key) ? false : (seen.add(key), true);
	});
	return once.length > 0 ? once : undefined;
};

/**
 * What two kinds answered of one source row, as one answer: the worst state, every reason, note and gap, and the
 * first record's id (the sheet's own, `a`'s kind lands first).
 */
export function mergeLanded(a: LandedRow, b: LandedRow): LandedRow {
	const worst = WORSE[b.state] > WORSE[a.state] ? b : a;
	const id = a.id ?? b.id;
	const reasons = joined(a.reasons, b.reasons);
	const notes = joined(a.notes, b.notes);
	const gaps = joined(a.missing_fields, b.missing_fields);
	return {
		index: worst.index,
		source_key: worst.source_key,
		state: worst.state,
		...(id ? { id } : {}),
		...(reasons ? { reasons } : {}),
		...(notes ? { notes } : {}),
		...(gaps ? { missing_fields: gaps } : {})
	};
}
