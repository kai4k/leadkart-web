/**
 * The "pick a member of the company" state of a directory typeahead (the manager picker, "Reports to", the transfer
 * target, the audit feed's "Who did it"): what is typed, and the members Go's directory search answers
 * (`GET /users?q=`, C3-2, 2 to 100 characters, one page of 20), never the whole company read into a `<select>`.
 * `keep` narrows the hits to the ones the form may offer (an eligible manager, an active target). Same shape as
 * `createMemberPicker` (`createTypeahead`), so a `Combobox` binds either. Call it while a component initialises (it
 * creates a query).
 */
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import type { Page } from '#lib/api/pagination.ts';
import { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import { directorySearchQuery } from './queries';
import { memberFilterOptions } from './view-models-lifecycle';
import type { UserStatusCounts } from './api';
import type { UserDto, UserStatusFilter } from './types';

export interface DirectoryPickerOptions {
	/** Whom the search reaches: the active members (default), or everyone (leavers included, for a trail). */
	status?: UserStatusFilter;
	/** The hits the form may offer. */
	keep?: (member: UserDto) => boolean;
}

type DirectoryOption = { value: string; label: string; disabled?: boolean };

export function createDirectoryPicker(opts: () => DirectoryPickerOptions = () => ({})) {
	return createTypeahead(() => ({
		search: (typed) => directorySearchQuery(typed, () => opts().status ?? 'active'),
		rows: (data: Page<UserDto, UserStatusCounts>) => data.items,
		keep: opts().keep,
		// a member who left reads "(left)", as every member pick-list does; a cut search says so in a line of its own
		toOptions: (rows, data): DirectoryOption[] => [
			...memberFilterOptions(rows),
			...(data?.has_more
				? [{ value: '', label: get(_)('common.morePeopleMatch'), disabled: true }]
				: [])
		],
		noMatch: 'No team member matches'
	}));
}

export type DirectoryPicker = ReturnType<typeof createDirectoryPicker>;
