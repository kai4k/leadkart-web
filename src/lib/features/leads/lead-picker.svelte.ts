/**
 * The "pick a lead" state a typeahead needs (the quotation form's customer): what is typed, and the leads Go lets this
 * person see that match the name (`GET /crm/leads?name=`, the caller's own scope, ADR 0075/0076; a lead outside it is
 * never offered). Call it while a component initialises (it creates a query).
 */
import { createQuery } from '@tanstack/svelte-query';
import { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import { serverSearchText } from '#lib/utils/search-text.ts';
import { listLeads } from './api';
import { leadsKeys } from './queries';
import { phoneLabel } from '#lib/utils/indian-formats.ts';
import { locationLabel, STATE_NOT_SET } from './view-models';
import type { CrmLeadDto } from './schemas';

/**
 * Go's `name=` filter is the start of the contact's name, any case, so the typeahead's rule is the one every picker uses:
 * asked from two characters, counted as Go counts them, cut at 100 (`serverSearchText`). `withState`: an option says
 * when its lead has no state (the quotation's customer, whose GST is worked out from it; not the cheque's).
 *
 * One page is the whole answer here, so the search asks for the name sort: under it Go walks the name index from the
 * prefix and the page is full; under any other sort the name is a filter of that walk and a page may be short or
 * empty with more behind it (BFF 5bb).
 */
export function createLeadPicker(opts: { withState?: boolean } = {}) {
	return createTypeahead(() => ({
		search: (typed) =>
			createQuery(() => {
				const name = serverSearchText(typed()) ?? '';
				return {
					queryKey: [...leadsKeys.all, 'picker', name] as const,
					queryFn: ({ signal }: { signal: AbortSignal }) =>
						listLeads({ name, sort: 'name:asc', page_size: 20 }, signal),
					enabled: name !== '',
					staleTime: 30_000
				};
			}),
		rows: (data: { items: CrmLeadDto[] }) => data.items,
		toOptions: (leads: CrmLeadDto[]) =>
			leads.map((l) => ({
				value: l.id,
				label: l.contact_name,
				// a lead without a state cannot be quoted (GOR-I1): the picker says so before it is chosen
				description: [
					phoneLabel(l.phone_e164),
					locationLabel(l),
					opts.withState && !l.state_code ? STATE_NOT_SET : undefined
				]
					.filter(Boolean)
					.join(' · ')
			})),
		noMatch: 'No lead matches'
	}));
}
