/**
 * The unique values an import's rows take (lane DR, BFF 5y; the CLI's `cmd/import-workbook/run/taken.go`): a customer's
 * phone, a supplier's GSTIN, a product's SKU, a batch number under its product, an opening bill's natural key. They are
 * Go's to judge: Go names them in its answer (`takes`, opaque), the web only carries them back. A dry run lands nothing,
 * so a later chunk cannot see what an earlier one would take: the chunk is sent again with the values its rows take that
 * an earlier chunk of the import took, each with the row that took it first (`assume_taken`), and Go answers a repeat as
 * it answers one inside a chunk. A commit carries what the earlier commits took, so both name the same first row.
 *
 * A value is unique within the kind that took it: here it is named with that kind (`takenValue`), and each kind's
 * request carries its own (`assumeTakenOf`). Pure.
 */
import { MAX_CHUNK_BYTES } from './import-chunking.ts';

/** Go's bound on one request's `assume_taken` (`400 import_request_invalid` `too_many` past it). */
export const MAX_ASSUME_TAKEN = 500;

/** What one row took: its source key, and each value named with the kind that took it (`takenValue`). */
export interface RowTakes {
	key: string;
	values: readonly string[];
}

const SEP = '\u0000';

/** A value as the web keeps it: with the kind that took it (Go's values are opaque, unique per kind). */
export const takenValue = (kind: string, value: string): string => `${kind}${SEP}${value}`;

/** `kind`'s values of `taken`, as Go's `assume_taken` for a request of that kind; none when it has none. */
export function assumeTakenOf(
	kind: string,
	taken: Readonly<Record<string, string>> | undefined
): Record<string, string> | undefined {
	const prefix = `${kind}${SEP}`;
	const own = Object.entries(taken ?? {}).flatMap(([value, key]) =>
		value.startsWith(prefix) ? [[value.slice(prefix.length), key] as const] : []
	);
	return own.length > 0 ? Object.fromEntries(own) : undefined;
}

/** Each value `rows` took, with the first row (in the order given) that took it. */
export function claimsOf(rows: Iterable<RowTakes | undefined>): Map<string, string> {
	const claims = new Map<string, string>();
	for (const row of rows) {
		if (!row) continue;
		for (const value of row.values) if (!claims.has(value)) claims.set(value, row.key);
	}
	return claims;
}

/** What `rows` take that `claims` holds, with the row that took each: a request's `taken`; none when nothing. */
export function claimedBy(
	rows: Iterable<RowTakes | undefined>,
	claims: ReadonlyMap<string, string>
): Record<string, string> | undefined {
	const taken: Record<string, string> = {};
	for (const row of rows)
		for (const value of row?.values ?? []) {
			const key = claims.get(value);
			if (key !== undefined) taken[value] = key;
		}
	return Object.keys(taken).length > 0 ? taken : undefined;
}

/** The longest of `keys` as JSON writes it (`""` for none): the most a carried value's key can cost. */
export function longestKey(keys: Iterable<string>): string {
	let longest = '';
	for (const key of keys)
		if (JSON.stringify(key).length > JSON.stringify(longest).length) longest = key;
	return longest;
}

/**
 * Every value the first `n` rows take, each with `keyBound`: the most a request of them can send back. A value goes
 * back with the key of the row that claimed it, never the row's own, so it is costed with the longest key a claim
 * may name (the CLI's `takenCost`).
 */
const everyValue = (
	takes: readonly (RowTakes | undefined)[],
	n: number,
	keyBound: string
): Record<string, string> =>
	Object.fromEntries(
		takes.slice(0, n).flatMap((row) => (row ? row.values.map((v) => [v, keyBound] as const) : []))
	);

/**
 * A dry-run chunk to send again (the CLI's `again`), from its first answer's `takes` (by place in the chunk): when a row
 * takes a value an earlier chunk took (`claim`: the row that took it first, for the row at that place), the chunk goes
 * again carrying them. It is cut, as the CLI cuts it, so that every value its rows could send back fits beside them: at
 * most `MAX_ASSUME_TAKEN`, and `size` (the body of the first `rows` rows carrying `taken`) within `maxBytes`, each value
 * costed with `keyBound`, the longest key `claim` may answer (`longestKey` of the claimers). Answers how
 * many rows go again (the rest start the next chunk) and what they carry; none when the chunk stands as answered.
 */
export function sendAgain(
	takes: readonly (RowTakes | undefined)[],
	claim: (value: string, at: number) => string | undefined,
	size: (rows: number, taken: Record<string, string>) => number,
	keyBound: string,
	maxBytes: number = MAX_CHUNK_BYTES
): { rows: number; taken: Record<string, string> | undefined } | undefined {
	// a chunk whose rows take nothing stands (a strict kind's always does)
	if (!takes.some((row) => row?.values.length)) return undefined;
	const takenOf = (n: number) => {
		const taken: Record<string, string> = {};
		takes.slice(0, n).forEach((row, at) => {
			for (const value of row?.values ?? []) {
				const key = claim(value, at);
				if (key !== undefined && !(value in taken)) taken[value] = key;
			}
		});
		return Object.keys(taken).length > 0 ? taken : undefined;
	};
	const fits = (n: number) => {
		const every = everyValue(takes, n, keyBound);
		return Object.keys(every).length <= MAX_ASSUME_TAKEN && size(n, every) <= maxBytes;
	};
	let rows = takes.length;
	if (!fits(rows)) {
		// the largest prefix that fits (one row always goes: Go judges a row over the bounds)
		let low = 1;
		while (low < rows) {
			const mid = Math.ceil((low + rows) / 2);
			if (fits(mid)) low = mid;
			else rows = mid - 1;
		}
		rows = low;
	}
	const taken = takenOf(rows);
	return rows === takes.length && !taken ? undefined : { rows, taken };
}
