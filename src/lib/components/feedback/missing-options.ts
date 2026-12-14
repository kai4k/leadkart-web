/**
 * A list's "Missing" filter (Go's `?missing=`): one option per gap field of the kind, from the kind's words ("No HSN").
 * A part's gaps (a medicine's batches) carry the part's prefix (`batch.mrp`) and its own words ("A batch with no MRP").
 * Its own file, so a list reads only the words it passes (see `missing-field-words.ts`).
 */
import type { FieldWords } from './missing-field-words.ts';

export function missingOptions<K extends string, P extends string = ''>(
	words: Readonly<Record<K, FieldWords>>,
	prefix: P = '' as P,
	lead = 'No'
): { value: `${P}${K}`; label: string }[] {
	return (Object.entries(words) as [K, FieldWords][]).map(([field, w]) => ({
		value: `${prefix}${field}`,
		label: `${lead} ${w.name}`
	}));
}
