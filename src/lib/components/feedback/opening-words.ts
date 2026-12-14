/**
 * An opening bill's gap fields and their names (`missing-field-words.ts`), a customer's (receivables) and a supplier's
 * (payables) alike: the Open bills import lands a bill without a number, which is filled in once (lane OA, BFF 5ab).
 * The receivables and payables lists' `?missing=` filter reads them. Also the header line both sides' details show.
 */
import { formatDate } from '#lib/utils/format.ts';
import type { FieldWords } from './missing-field-words.ts';

export const OPENING_WORDS = {
	bill_number: { name: 'bill number' }
} as const satisfies Record<string, FieldWords>;

/** What an opening balance is, as both sides' DTOs carry it. */
interface OpeningEntry {
	readonly kind: 'bill' | 'difference' | 'on_account';
	/** the old books' number: empty for a difference, maybe for a bill (its gap) or an on-account entry */
	readonly number: string;
	readonly bill_date: string;
}

/**
 * An opening balance's header line: its number when it has one, and what happened on its date: a bill was billed, a
 * difference stood, an on-account entry was `received` (from a customer) or `paid` (to a supplier).
 */
export function openingLine(o: OpeningEntry, onAccount: 'received' | 'paid'): string {
	const verb = o.kind === 'on_account' ? onAccount : o.kind === 'difference' ? 'as of' : 'billed';
	const said = `from the old books, ${verb} ${formatDate(o.bill_date)}`;
	return o.number ? `${o.number} · ${said}` : `F${said.slice(1)}`;
}
