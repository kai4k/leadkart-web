/**
 * One chunk of a single sheet's import, landed as the sheet's kinds (`routeSheetRows`): each kind that takes a row of
 * the chunk is sent its rows in turn, in the order the sheet lands them (a customer, then its account), and the
 * answers come back as one per row (`mergeLanded`). One sheet is one import per kind: the first kind keeps the
 * chunk's import and command id, every other kind's are derived from them, so a retry of a chunk after a lost answer
 * resends the same ids to every kind and Go replays what it did.
 *
 * A dry run assumes the keys an earlier kind of the chunk took as landed (an account names its customer, which a dry
 * run did not write), and the keys earlier chunks held, each for its own kind (`assume_keys`, a key is unique per kind).
 * A commit goes to one kind (`body.leg`): the plan (`workbook/workbook-plan.ts`) cuts each kind's requests and says which is
 * its last, so `last_chunk` is the request's own.
 */
import type { BulkImportBody, ChunkAnswer } from '../types.ts';
import { landedAnswer, landRows, type LandedRow } from './api.ts';
import { assumeTakenOf, takenValue } from '../import-taken-values.ts';
import { addKey, assumeKeys, noKeys } from './links.ts';
import { mergeLanded, routeSheetRows } from './workbook-route.ts';
import type { SheetRow, WorkbookSheet, WorkbookSheetKey } from './workbook-sheets.ts';

/** One side of an import whose credits can be applied oldest first, under the import id Go knows it by. */
export interface CreditImport {
	side: 'customer' | 'supplier';
	importId: string;
}

/**
 * The credit imports a landed sheet holds: the open-bills file lands its customers' bills as `opening_receivables` under
 * the import's own id and its suppliers' as `opening_payables` under the id derived from it (`landSheetChunk`), so both
 * sides; every other sheet holds none.
 */
export function creditImportsOf(sheetKind: WorkbookSheetKey, importId: string): CreditImport[] {
	if (sheetKind !== 'open_bills') return [];
	return [
		{ side: 'customer', importId },
		{ side: 'supplier', importId: derivedId(importId, 'opening_payables') }
	];
}

/** A UUID derived from `seed` and `salt`: the same pair is always the same id (a hash, not a secret). */
export function derivedId(seed: string, salt: string): string {
	let [h1, h2, h3, h4] = [1779033703, 3144134277, 1013904242, 2773480762];
	for (const ch of `${seed}:${salt}`) {
		const k = ch.codePointAt(0) ?? 0;
		h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
		h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
		h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
		h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
	}
	h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
	h2 = Math.imul(h4 ^ (h2 >>> 19), 2869860233);
	h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
	h4 = Math.imul(h2 ^ (h4 >>> 22), 2716044179);
	const hex = [h1 ^ h2 ^ h3 ^ h4, h2 ^ h1, h3 ^ h1, h4 ^ h1].map((n) =>
		(n >>> 0).toString(16).padStart(8, '0')
	);
	const all = hex.join('');
	// version 8 (custom), variant 10xx
	return `${all.slice(0, 8)}-${all.slice(8, 12)}-8${all.slice(13, 16)}-${((parseInt(all[16] ?? '0', 16) & 3) | 8).toString(16)}${all.slice(17, 20)}-${all.slice(20, 32)}`;
}

/** Each of the chunk's rows as the sheet's kinds answered it, one answer per row (a row no kind takes is to fix). */
export async function landSheetChunk(
	sheet: WorkbookSheet,
	body: BulkImportBody<SheetRow>,
	commandId: string
): Promise<LandedRow[]> {
	const { legs, unrouted } = routeSheetRows(sheet, body.rows);
	const passed = noKeys();
	// the keys of earlier chunks this dry run takes as landed, each for the kind that holds it
	for (const route of sheet.kinds)
		for (const key of body.assume_keys?.[route.kind] ?? []) addKey(passed, route.kind, key);

	const merged: (LandedRow | undefined)[] = body.rows.map(() => undefined);
	for (const { at, reason } of unrouted)
		merged[at] = {
			index: at,
			source_key: body.rows[at]?.source_key ?? '',
			state: 'to_fix',
			reasons: [{ code: reason.code, field: reason.field }]
		};

	for (const leg of legs) {
		const { route } = leg;
		if (body.leg && body.leg !== route.kind) continue;
		const first = route === sheet.kinds[0];
		const assume = body.dry_run
			? assumeKeys(
					route.kind,
					leg.rows.map(({ row }) => row),
					passed
				)
			: undefined;
		// the values of earlier chunks these rows take, this kind's own (lane DR, BFF 5y)
		const taken = assumeTakenOf(route.kind, body.taken);
		const answer = await landRows(
			route.path,
			{
				dry_run: body.dry_run,
				import_id: first ? body.import_id : derivedId(body.import_id, route.kind),
				file_name: body.file_name,
				last_chunk: body.last_chunk,
				...(assume ? { assume_keys: assume } : {}),
				...(taken ? { assume_taken: taken } : {}),
				rows: leg.rows.map(({ row }) => row)
			},
			first || body.leg ? commandId : derivedId(commandId, route.kind)
		);
		for (const row of answer) {
			const at = leg.rows[row.index]?.at;
			if (at === undefined) continue;
			// a value is unique within the kind that took it: the row's answer names it with the kind
			const takes = row.takes?.map((value) => takenValue(route.kind, value));
			const mine = { ...row, index: at, ...(takes?.length ? { takes } : {}) };
			const before = merged[at];
			merged[at] = before ? mergeLanded(before, mine) : mine;
			if (row.state === 'created' || row.state === 'incomplete')
				addKey(passed, route.kind, leg.rows[row.index]?.row.source_key);
		}
	}
	return merged.flatMap((row, i) => (row ? [{ ...row, index: i }] : []));
}

/** The chunk as the wizard reads it: every row's answer (`landSheetChunk`). */
export async function sendSheetChunk(
	sheet: WorkbookSheet,
	body: BulkImportBody<SheetRow>,
	commandId: string
): Promise<ChunkAnswer> {
	return {
		refused: false,
		results: (await landSheetChunk(sheet, body, commandId)).map(landedAnswer)
	};
}
