/**
 * The "pick a member" state every assignee Combobox needs: what is typed, the options Go would accept
 * (`GET /users/search` lists only eligible targets, ADR 0076 W5), and what to say while there are none.
 * One factory for the lead handover, the task handover and any later picker. Call it while a component initialises
 * (it creates a query).
 */
import { searchReady } from '#lib/utils/search-text.ts';
import type { MemberSearchPurpose } from './api';
import { membershipSearchQuery } from './queries';
import { memberSearchOptions } from './view-models';

/** `purpose`: whose owner is being picked, because Go bounds the two searches differently (default: a lead's). */
export function createMemberPicker(purpose: MemberSearchPurpose = 'lead') {
	let typed = $state('');
	const search = membershipSearchQuery(() => typed, purpose);
	const options = $derived(memberSearchOptions(search.data?.members ?? []));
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
			return searchReady(typed) ? 'No team member matches' : 'Type at least two characters';
		}
	};
}

export type MemberPicker = ReturnType<typeof createMemberPicker>;
