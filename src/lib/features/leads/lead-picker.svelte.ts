/**
 * The "pick a lead" state a typeahead needs (the quotation form's customer): what is typed, and the leads Go lets this
 * person see that match the name (`GET /crm/leads?name=`, the caller's own scope, ADR 0075/0076; a lead outside it is
 * never offered). Call it while a component initialises (it creates a query).
 */
import { createQuery } from '@tanstack/svelte-query';
import { searchReady, serverSearchText } from '#lib/utils/search-text.ts';
import { listLeads } from './api';
import { leadsKeys } from './queries';
import { locationLabel, phoneLabel } from './view-models';

/**
 * Go's `name=` filter takes any text (a contains match), so the typeahead's rule is the one every picker uses:
 * asked from two characters, counted as Go counts them, cut at 100 (`serverSearchText`).
 */
export function createLeadPicker() {
	let typed = $state('');
	const search = createQuery(() => {
		const name = serverSearchText(typed) ?? '';
		return {
			queryKey: [...leadsKeys.all, 'picker', name] as const,
			queryFn: ({ signal }: { signal: AbortSignal }) => listLeads({ name, page_size: 20 }, signal),
			enabled: name !== '',
			staleTime: 30_000
		};
	});
	const options = $derived(
		(search.data?.items ?? []).map((l) => ({
			value: l.id,
			label: l.contact_name,
			description: [phoneLabel(l.phone_e164), locationLabel(l)].filter(Boolean).join(' · ')
		}))
	);
	return {
		setQuery(q: string): void {
			typed = q;
		},
		get options() {
			return options;
		},
		get loading() {
			return search.isFetching;
		},
		get failed() {
			return search.isError;
		},
		get emptyState() {
			return searchReady(typed) ? 'No lead matches' : 'Type at least two characters';
		}
	};
}
