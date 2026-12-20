/**
 * The one rule of a search box that asks Go (`?q=` and the pickers): trimmed, 2 to 100 characters, counted as Go
 * counts them (one emoji is one character, not two UTF-16 units). Outside it Go answers 400
 * `search_query_too_short` / `_too_long`. `SEARCH_MAX` is every box's `maxlength`. A route whose Go minimum differs
 * passes its own `min` (LB-10's customer search: 3).
 */
const SEARCH_MIN = 2;
export const SEARCH_MAX = 100;

const characters = (text: string) => [...text.trim()].length;

const DOCUMENT_NUMBER = /^(?=.*\d)[A-Za-z0-9/-]*$/;

/** The longest document number most screens' boxes take (Go caps the number each list matches, 16 by default). */
const DOCUMENT_NUMBER_MAX = 16;

/**
 * A document number as typed: one word holding a digit, up to `max` characters. A route whose Go bounds differ passes
 * its own (`max`: the invoices list takes numbers up to 20), so a longer number is still read as a number.
 */
export function documentNumber(typed: string, max = DOCUMENT_NUMBER_MAX): string | undefined {
	const text = typed.trim();
	return text.length <= max && DOCUMENT_NUMBER.test(text) ? text : undefined;
}

/** May this text be asked: 2 (or `min`) to 100 characters, trimmed. */
export function searchReady(typed: string, min = SEARCH_MIN): boolean {
	const n = characters(typed);
	return n >= min && n <= SEARCH_MAX;
}

/**
 * What a search box asks Go: the trimmed text cut at the longest Go takes, or nothing while it is shorter than the
 * shortest, so the list shows everyone instead of a 400.
 */
export function serverSearchText(typed: string, min = SEARCH_MIN): string | undefined {
	const text = [...typed.trim()].slice(0, SEARCH_MAX).join('');
	return searchReady(text, min) ? text : undefined;
}
