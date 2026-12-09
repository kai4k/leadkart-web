/**
 * Which column of the file fills which field: a suggestion the person confirms. Names are compared normalised (lower
 * case, letters and digits only), so `E-mail`, `email` and `EMAIL ` are one name.
 */
import type { ImportField } from './types.ts';

const normalise = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * Every field's column (its index in `headers`) or null. An exact label or alias match is taken first for every
 * field, then a header that starts with one (`Email address` before `Manager email`), then a header that contains
 * one; each field takes the first free header that matches, and a header serves one field.
 */
export function suggestColumns(
	fields: readonly ImportField[],
	headers: readonly string[]
): Record<string, number | null> {
	const names = headers.map(normalise);
	const wanted = fields.map((f) => [f.label, ...f.aliases].map(normalise).filter(Boolean));
	const found: Record<string, number | null> = Object.fromEntries(fields.map((f) => [f.key, null]));
	const taken = new Set<number>();
	const passes = [
		(name: string, want: string) => name === want,
		(name: string, want: string) => name.startsWith(want),
		(name: string, want: string) => name.includes(want)
	];
	for (const matches of passes) {
		fields.forEach((field, f) => {
			if (found[field.key] !== null) return;
			const at = names.findIndex(
				(name, i) => name !== '' && !taken.has(i) && wanted[f].some((want) => matches(name, want))
			);
			if (at === -1) return;
			found[field.key] = at;
			taken.add(at);
		});
	}
	return found;
}
