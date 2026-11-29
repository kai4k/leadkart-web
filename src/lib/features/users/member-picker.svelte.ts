/**
 * The "pick a member" state every assignee Combobox needs: what is typed, the options Go would accept
 * (`GET /users/search` lists only eligible targets, ADR 0076 W5), and what to say while there are none.
 * One factory for the lead handover, the task handover and any later picker (`createTypeahead` is the shape). Call it
 * while a component initialises (it creates a query).
 */
import { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import type { MemberSearchPurpose } from './api';
import { membershipSearchQuery } from './queries';
import { memberSearchOptions } from './view-models';

/** `purpose`: whose owner is being picked, because Go bounds the two searches differently (default: a lead's). */
export function createMemberPicker(purpose: MemberSearchPurpose = 'lead') {
	return createTypeahead(() => ({
		search: (typed) => membershipSearchQuery(typed, purpose),
		rows: (data) => data.members,
		toOptions: memberSearchOptions,
		noMatch: 'No team member matches'
	}));
}

export type MemberPicker = ReturnType<typeof createMemberPicker>;
