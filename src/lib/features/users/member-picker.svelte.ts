/**
 * The "pick a member" state every assignee Combobox needs: what is typed, the options Go would accept
 * (`GET /users/search` lists the members still with the company, ADR 0076 W5 / ADR 0079; a switched-off one reads
 * "<name> · Inactive"), and what to say while there are none. One factory for the lead handover, the task handover and
 * any later picker (`createTypeahead` is the shape). Call it while a component initialises (it creates a query).
 */
import { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import type { MemberSearchPurpose } from './api';
import { membershipSearchQuery } from './queries';
import { memberSearchOptions } from './view-models';

export interface MemberPickerOptions {
	/**
	 * Offer active members only. A leaver's hand-over receiver must be Active (Go refuses a switched-off one), so the
	 * hand-over pickers set it; an ordinary assignee picker leaves it off (a switched-off member may hold leads and tasks).
	 */
	activeOnly?: boolean;
}

/** `purpose`: whose owner is being picked, because Go bounds the two searches differently (default: a lead's). */
export function createMemberPicker(
	purpose: MemberSearchPurpose = 'lead',
	{ activeOnly = false }: MemberPickerOptions = {}
) {
	return createTypeahead(() => ({
		search: (typed) => membershipSearchQuery(typed, purpose),
		rows: (data) => data.members,
		keep: activeOnly ? (m) => m.status === 'active' : undefined,
		toOptions: memberSearchOptions,
		noMatch: 'No team member matches'
	}));
}

export type MemberPicker = ReturnType<typeof createMemberPicker>;
