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
