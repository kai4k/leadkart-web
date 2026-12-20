/**
 * The one rule of a search box that asks Go (`?q=` and the pickers): trimmed, 2 to 100 characters, counted as Go
 * counts them (one emoji is one character, not two UTF-16 units). Outside it Go answers 400
 * `search_query_too_short` / `_too_long`. `SEARCH_MAX` is every box's `maxlength`. A route whose Go minimum differs
 * passes its own `min` (LB-10's customer search: 3).
 */
const SEARCH_MIN = 2;
export const SEARCH_MAX = 100;

const characters = (text: string) => [...text.trim()].length;

/** A document number as typed: one word holding a digit (Go caps the number it matches). */
export function documentNumber(typed: string): string | undefined {
	const text = typed.trim();
	return /^(?=.*\d)[A-Za-z0-9/-]{1,16}$/.test(text) ? text : undefined;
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
