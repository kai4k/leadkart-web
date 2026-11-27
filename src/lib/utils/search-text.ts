/** The shortest and longest text a Go list search takes (`?q=`: 400 `search_query_too_short` / `_too_long` outside it). */
export const SEARCH_MIN = 2;
export const SEARCH_MAX = 100;

/**
 * What a search box asks Go: the trimmed text cut at the longest Go takes (in characters, as Go counts them), or
 * nothing while it is shorter than the shortest, so the list shows everyone instead of a 400.
 */
export function serverSearchText(typed: string, min = SEARCH_MIN): string | undefined {
	const text = [...typed.trim()].slice(0, SEARCH_MAX).join('');
	return [...text].length >= min ? text : undefined;
}
