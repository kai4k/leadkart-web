/**
 * How a workbook's sheets link (`docs/import/workbook-v1.md`, "Source key"; the CLI's `links`): a product names its
 * contract manufacturer (a supplier), a batch its product and manufacturer, an open bill its party (a customer or a
 * supplier, by its party kind). From them: the keys a dry-run chunk assumes, the sheets a sheet depends on, and a
 * sheet's chunks. Pure.
 */
import { chunkRows } from '../chunks.ts';
import type { WorkbookRow } from '../workbook/kind.ts';
import type { WorkbookKindKey } from '../workbook/sheets.ts';
import type { BookRow, BookSheet } from './book.ts';

/** A link column: the member and the kind of the record it names (an open bill's party: by its party kind). */
interface Link {
	member: string;
	kinds: readonly WorkbookKindKey[];
	parent: (row: WorkbookRow) => WorkbookKindKey | undefined;
}

const always = (kind: WorkbookKindKey) => (): WorkbookKindKey => kind;

const PARTY: Readonly<Record<string, WorkbookKindKey>> = {
	customer: 'customer_accounts',
	supplier: 'suppliers'
};

/** Each kind's link columns (`docs/import/workbook-v1.md`, "Source key"; the CLI's `links`). */
const LINKS: Partial<Record<WorkbookKindKey, readonly Link[]>> = {
	products: [{ member: 'manufacturer_key', kinds: ['suppliers'], parent: always('suppliers') }],
	batches: [
		{ member: 'product_key', kinds: ['products'], parent: always('products') },
		{ member: 'manufacturer_key', kinds: ['suppliers'], parent: always('suppliers') }
	],
	opening_bills: [
		{
			member: 'party_key',
			kinds: ['customer_accounts', 'suppliers'],
			parent: (row) => PARTY[(row.party_kind ?? '').trim().toLowerCase()]
		}
	]
};

export const SOURCE_KEY = 'source_key';

export type Keys = Map<WorkbookKindKey, Set<string>>;

export function addKey(keys: Keys, kind: WorkbookKindKey, key: string | undefined): void {
	if (!key) return;
	const set = keys.get(kind) ?? new Set<string>();
	set.add(key);
	keys.set(kind, set);
}

/** The keys a dry-run chunk of `kind` assumes: its rows' parents earlier sheets passed, its own keys earlier chunks passed. */
export function assumeKeys(
	kind: WorkbookKindKey,
	rows: readonly BookRow[],
	passed: Keys
): Record<string, string[]> | undefined {
	const held: Keys = new Map();
	const add = (k: WorkbookKindKey | undefined, key: string | undefined) => {
		if (k && key && passed.get(k)?.has(key) && !held.get(k)?.has(key)) addKey(held, k, key);
	};
	for (const { row } of rows) {
		for (const link of LINKS[kind] ?? []) add(link.parent(row), row[link.member]);
		add(kind, row[SOURCE_KEY]);
	}
	return held.size > 0 ? Object.fromEntries([...held].map(([k, set]) => [k, [...set]])) : undefined;
}

/** A sheet's rows cut into requests, each measured at its largest: every link and its own key assumed. */
export function chunksOf(sheet: BookSheet, fileName: string): BookRow[][] {
	const encode = (part: BookRow[]) => {
		const assume: Keys = new Map();
		for (const { row } of part) {
			for (const link of LINKS[sheet.key] ?? [])
				for (const kind of link.kinds) addKey(assume, kind, row[link.member]);
			addKey(assume, sheet.key, row[SOURCE_KEY]);
		}
		return JSON.stringify({
			dry_run: true,
			import_id: crypto.randomUUID(),
			file_name: fileName,
			last_chunk: false,
			assume_keys: Object.fromEntries([...assume].map(([k, set]) => [k, [...set]])),
			rows: part.map((row) => row.row)
		});
	};
	return chunkRows(sheet.rows, encode);
}

export const sendable = (sheet: BookSheet) =>
	!sheet.refused && !sheet.denied && sheet.rows.length > 0;

/** The kinds a sheet's rows name a key of (a product with no manufacturer key names no supplier). */
export function linkedKinds(sheet: BookSheet): Set<WorkbookKindKey> {
	const kinds = new Set<WorkbookKindKey>();
	for (const { row } of sheet.rows)
		for (const link of LINKS[sheet.key] ?? []) {
			const kind = link.parent(row);
			if (kind && row[link.member]) kinds.add(kind);
		}
	return kinds;
}

/** An empty set of keys, by kind. */
export const noKeys = (): Keys => new Map();
