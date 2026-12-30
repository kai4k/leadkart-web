/**
 * How a workbook's kinds link (`docs/import/workbook-v1.md`, "Source key"; the CLI's `links`; conformance design 4.2.2):
 * a product names its contract manufacturer (a supplier), a batch its product and manufacturer, a customer's account
 * the customer of the same key, an open receivable its customer account, an open payable its supplier and a lead's
 * follow-up the lead. From them:
 * the keys a dry-run chunk assumes (`assumeKeys`), per kind. Pure.
 */
import type { SheetRow, WorkbookKindKey } from './workbook-sheets.ts';

/** A link column: the member of the row that names a record of `kind`. */
export interface Link {
	member: string;
	kind: WorkbookKindKey;
}

export const SOURCE_KEY = 'source_key';

/** Each kind's link columns. */
export const LINKS: Readonly<Partial<Record<WorkbookKindKey, readonly Link[]>>> = {
	products: [{ member: 'manufacturer_key', kind: 'suppliers' }],
	batches: [
		{ member: 'product_key', kind: 'products' },
		{ member: 'manufacturer_key', kind: 'suppliers' }
	],
	customer_accounts: [{ member: SOURCE_KEY, kind: 'customers' }],
	opening_receivables: [{ member: 'party_key', kind: 'customer_accounts' }],
	opening_payables: [{ member: 'party_key', kind: 'suppliers' }],
	lead_follow_ups: [{ member: 'lead_key', kind: 'leads' }]
};

export type Keys = Map<WorkbookKindKey, Set<string>>;

/** An empty set of keys, by kind. */
export const noKeys = (): Keys => new Map();

export function addKey(keys: Keys, kind: WorkbookKindKey, key: string | undefined): void {
	if (!key) return;
	const set = keys.get(kind) ?? new Set<string>();
	set.add(key);
	keys.set(kind, set);
}

/**
 * The keys a dry-run chunk of `kind` assumes (`assume_keys`, by kind): each key its rows name (its parents) or hold (its
 * own) that `passed` says an earlier dry run took as landed. A dry run writes nothing, so without them Go would find the
 * parent missing and the repeat new.
 */
export function assumeKeys(
	kind: WorkbookKindKey,
	rows: readonly SheetRow[],
	passed: Keys
): Record<string, string[]> | undefined {
	const held: Keys = new Map();
	const add = (k: WorkbookKindKey, key: string | undefined) => {
		if (key && passed.get(k)?.has(key) && !held.get(k)?.has(key)) addKey(held, k, key);
	};
	for (const row of rows) {
		for (const link of LINKS[kind] ?? []) add(link.kind, row[link.member]);
		add(kind, row[SOURCE_KEY]);
	}
	return held.size > 0 ? Object.fromEntries([...held].map(([k, set]) => [k, [...set]])) : undefined;
}

/** Every key a chunk of `kind` could assume: its links and its own key (the largest its `assume_keys` can be). */
export function everyKey(
	kind: WorkbookKindKey,
	rows: readonly SheetRow[]
): Record<string, string[]> {
	const all: Keys = new Map();
	for (const row of rows) {
		for (const link of LINKS[kind] ?? []) addKey(all, link.kind, row[link.member]);
		addKey(all, kind, row[SOURCE_KEY]);
	}
	return Object.fromEntries([...all].map(([k, set]) => [k, [...set]]));
}
