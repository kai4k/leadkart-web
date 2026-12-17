/**
 * Names the member chips of a list's page-state filters (owner, team, requester) from the per-id names cache
 * (`GET /users/names`), whether or not the filter field is open: a filter restored by Back or applied from a saved
 * view reads "Owner: Asha Rao", never an id. Call it while the list's component initialises (it creates a query).
 */
import type { PageFilters, PageFiltersBase } from '#lib/hooks/use-page-filters.svelte.ts';
import { memberNamesQuery } from './queries';
import { attributionName } from './view-models-lifecycle';

export function nameMemberFilters<T extends PageFiltersBase>(
	pageFilters: () => PageFilters<T> | undefined
): void {
	const ids = () =>
		Object.values(pageFilters()?.memberValues ?? {}).flatMap((v) =>
			Array.isArray(v) ? v : v ? [v] : []
		);
	const names = memberNamesQuery(ids);
	$effect(() => {
		const known = names.data;
		const filters = pageFilters();
		if (!known || !filters) return;
		for (const id of ids()) if (known.has(id)) filters.name(id, attributionName(known, id));
	});
}
