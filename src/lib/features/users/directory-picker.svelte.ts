/**
 * The "pick a member of the company" state of a directory typeahead (the manager picker, "Reports to", the transfer
 * target, the audit feed's "Who did it"): what is typed, and the members Go's directory search answers
 * (`GET /users?q=`, C3-2, 2 to 100 characters, one page of 20), never the whole company read into a `<select>`.
 * `keep` narrows the hits to the ones the form may offer (an eligible manager, an active target). Same shape as
 * `createMemberPicker`, so a `Combobox` binds either. Call it while a component initialises (it creates a query).
 */
import { searchReady } from '#lib/utils/search-text.ts';
import { displayName } from '#lib/utils/person-name.ts';
import { directorySearchQuery } from './queries';
import type { UserDto, UserStatusFilter } from './types';

export interface DirectoryPickerOptions {
	/** Whom the search reaches: the active members (default), or everyone (leavers included, for a trail). */
	status?: UserStatusFilter;
	/** The hits the form may offer. */
	keep?: (member: UserDto) => boolean;
}

export function createDirectoryPicker(opts: () => DirectoryPickerOptions = () => ({})) {
	let typed = $state('');
	const search = directorySearchQuery(
		() => typed,
		() => opts().status ?? 'active'
	);
	const hits = $derived((search.data ?? []).filter((m) => opts().keep?.(m) ?? true));
	const options = $derived(
		hits.map((m) => ({
			value: m.membership_id,
			label: m.status === 'inactive' ? `${displayName(m)} (left)` : displayName(m),
			description: m.designation || undefined
		}))
	);
	return {
		setQuery(q: string): void {
			typed = q;
		},
		/** The members the options stand for (a form that needs more than the id reads them here). */
		get hits() {
			return hits;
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

export type DirectoryPicker = ReturnType<typeof createDirectoryPicker>;
