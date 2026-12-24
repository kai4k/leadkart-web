import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
import { searchReady } from '#lib/utils/search-text.ts';
import * as api from './api';

/**
 * Omni-search query. Asked only when `searchReady` (the one rule: 2 to 100
 * characters as Go counts them) — Go requires the minimum server-side, and
 * we avoid the round-trip on single characters.
 *
 * keepPreviousData (TanStack term) keeps the last result visible while
 * the next query lands — feels like typeahead without flashing empty
 * states on every keystroke.
 */
export function omniSearchQuery(getQuery: () => string) {
	return createQuery(() => {
		const q = getQuery();
		return {
			queryKey: ['search', 'omni', q],
			queryFn: ({ signal }) => api.omniSearch({ q, limit: 5 }, signal),
			enabled: searchReady(q),
			placeholderData: keepPreviousData,
			staleTime: 30_000
		};
	});
}

/** The record search: asked with the text Go takes (`serverSearchText`), never with a shorter one. */
export function recordSearchQuery(getText: () => string | undefined) {
	return createQuery(() => {
		const text = getText();
		return {
			queryKey: ['search', 'records', text],
			queryFn: ({ signal }) => api.searchRecords(text ?? '', signal),
			enabled: text !== undefined,
			placeholderData: keepPreviousData,
			staleTime: 30_000
		};
	});
}
