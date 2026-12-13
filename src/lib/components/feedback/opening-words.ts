/**
 * An opening bill's gap fields and their names (`missing-field-words.ts`), a customer's (receivables) and a supplier's
 * (payables) alike: the Open bills import lands a bill without a number, which is filled in once (lane OA, BFF 5ab).
 * The receivables and payables lists' `?missing=` filter reads them.
 */
import type { FieldWords } from './missing-field-words.ts';

export const OPENING_WORDS = {
	bill_number: { name: 'bill number' }
} as const satisfies Record<string, FieldWords>;
