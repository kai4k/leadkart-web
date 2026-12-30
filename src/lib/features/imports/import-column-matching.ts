/**
 * Which column of the file fills which field: a suggestion the person confirms. Names are compared normalised (lower
 * case, letters and digits only), so `E-mail`, `email` and `EMAIL ` are one name.
 */
import type { ImportField } from './types.ts';

const normalise = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** The headers the file repeats: a header and its `X (2)`, `X (3)`… (the reader's naming of a repeat). */
function repeatedHeaders(headers: readonly string[]): Set<number> {
	const at = new Map(headers.map((header, i) => [header.toLowerCase(), i]));
	const repeated = new Set<number>();
	headers.forEach((header, i) => {
		const base = /^(.+) \(\d+\)$/.exec(header)?.[1];
		const first = base === undefined ? undefined : at.get(base.toLowerCase());
		if (first === undefined) return;
		repeated.add(first);
		repeated.add(i);
	});
	return repeated;
}

/** The fields whose exact name the file holds twice, each with that header (`Name`): the person chooses which. */
export function repeatedColumns(
	fields: readonly ImportField[],
	headers: readonly string[]
): Record<string, string> {
	const repeated = repeatedHeaders(headers);
	const out: Record<string, string> = {};
	for (const field of fields) {
		const wanted = [field.label, ...field.aliases].map(normalise).filter(Boolean);
		const header = headers.find((h, i) => repeated.has(i) && wanted.includes(normalise(h)));
		if (header !== undefined) out[field.key] = header;
	}
	return out;
}

/**
 * The kind's own template (its headers in order, any case) needs no matching: field `i` is column `i`. Any other
 * file: null, and the person matches its columns.
 */
export function recogniseTemplate(
	fields: readonly ImportField[],
	template: readonly string[],
	found: readonly string[]
): Record<string, number> | null {
	const same =
		found.length === template.length &&
		found.every((header, i) => header.trim().toLowerCase() === template[i].toLowerCase());
	return same ? Object.fromEntries(fields.map((field, i) => [field.key, i])) : null;
}

/**
 * Every field's column (its index in `headers`) or null. An exact label or alias match is taken first for every
 * field, then a header that starts with one (`Email address` before `Manager email`), then a header that contains
 * one; each field takes the first free header that matches, and a header serves one field. A field whose exact name
 * the file repeats (`repeatedColumns`) is left null, and the repeats serve no field: which one it is, is the person's.
 */
export function suggestColumns(
	fields: readonly ImportField[],
	headers: readonly string[]
): Record<string, number | null> {
	const names = headers.map(normalise);
	const wanted = fields.map((f) => [f.label, ...f.aliases].map(normalise).filter(Boolean));
	const found: Record<string, number | null> = Object.fromEntries(fields.map((f) => [f.key, null]));
	const asked = repeatedColumns(fields, headers);
	const taken = repeatedHeaders(headers);
	const passes = [
		(name: string, want: string) => name === want,
		(name: string, want: string) => name.startsWith(want),
		(name: string, want: string) => name.includes(want)
	];
	for (const matches of passes) {
		fields.forEach((field, f) => {
			if (found[field.key] !== null || field.key in asked) return;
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
