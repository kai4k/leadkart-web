/**
 * A supplier's gap fields and their names (`missing-field-words.ts`): the suppliers list's `?missing=` filter
 * reads them.
 */
import type { FieldWords } from './missing-field-words.ts';

export const SUPPLIER_WORDS = {
	drug_licence: { name: 'drug licence' },
	mfg_licence: { name: 'manufacturing licence' }
} as const satisfies Record<string, FieldWords>;
