/**
 * The name of each field an imported record may miss (workbook importer): the one vocabulary of a gap, read by the
 * record trays, the refusal notes and "Complete your data" (`missing-field-copy.ts`) and by each list's `?missing=`
 * filter ("No mobile"). Each kind's table is exactly Go's gap fields of that kind (the contract's `?missing=` values,
 * the company's `missing_fields`), so a list's filter options are its keys. One file per list that filters by it
 * (`customer-words.ts`, `stock-words.ts`, `supplier-words.ts`): a list's first load carries only its own kind's words,
 * not the others' (a shared file lands whole on every list that reads any of it). The company's words, read only by
 * the lazy notes, live here.
 */

import type { MissingKind } from '#lib/api/api-errors.ts';

/**
 * Every kind of record a gap is counted on: the kinds a refusal names (`MissingKind`) and the opening bills, whose gap
 * blocks nothing (lane OA, BFF 5ab): "Complete your data" counts them, no action is refused for them.
 */
export type GapKind = MissingKind | 'opening_receivable' | 'opening_payable';

/** A field's name in a line ("No HSN") and its article in a sentence ("Add an HSN"): `a` unless it says. */
export interface FieldWords {
	readonly name: string;
	readonly article?: 'a' | 'an' | 'the';
}

export const COMPANY_WORDS = {
	gstin: { name: 'GSTIN' },
	state: { name: 'state' },
	pan: { name: 'PAN' },
	drug_licence: { name: 'drug licence' },
	phone: { name: 'phone number' },
	address: { name: 'address', article: 'an' }
} as const satisfies Record<string, FieldWords>;
