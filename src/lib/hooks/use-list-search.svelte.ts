/**
 * `createListSearch`: the text typed in a list's search box, kept in the page and NOT in the URL.
 * A name, an email or a tenant slug someone searches for does not belong in the address bar (CLAUDE.md
 * rule 10), but Back must still bring the box and its rows back. SvelteKit does that with a `snapshot`,
 * which only a `+page.svelte` can export, so the page owns this and hands it to the list:
 *
 *   const search = createListSearch();
 *   export const snapshot = search.snapshot;
 *   <CompaniesApp {search} />
 *
 * The text is NEVER part of the snapshot (it would outlive a sign-out in `sessionStorage`): it stays in memory
 * for the person who typed it and the list it was typed in (`createPersonMemory`); the snapshot is an opaque key.
 */
import { page } from '$app/state';
import { createPersonMemory } from './person-memory.svelte';

export interface ListSearch {
	/** The text last searched for: trimmed, as the box hands it over. */
	value: string;
	/** SvelteKit's `snapshot`: an opaque key goes into history on leaving; Back swaps it for the text. */
	readonly snapshot: { capture: () => string; restore: (key: string) => void };
}

function currentList(): string {
	return (page as { route?: { id?: string | null } }).route?.id ?? '';
}

export function createListSearch(): ListSearch {
	let value = $state('');
	const memory = createPersonMemory<string>(currentList());

	return {
		get value() {
			return value;
		},
		set value(next: string) {
			value = next;
		},
		snapshot: {
			capture: () => memory.capture(value || undefined),
			restore: (restored) => {
				value = memory.recall(restored) ?? '';
			}
		}
	};
}
