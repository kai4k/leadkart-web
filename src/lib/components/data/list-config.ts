/**
 * The list config contract (W3 lists, spec §5): what one list declares so the shared toolbar, filter bar, sort menu
 * and register serve it. The sort types live with `createListSort` (`#lib/hooks/use-list-sort.svelte.ts`) and are
 * re-exported here, so a feature's `list-config.ts` reads every list type from one place.
 */
export type {
	ListSort,
	ListSortDir,
	ListSortOption,
	ListSortSpec
} from '#lib/hooks/use-list-sort.svelte.ts';
