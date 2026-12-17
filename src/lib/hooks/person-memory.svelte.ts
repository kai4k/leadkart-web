/**
 * What a list keeps across Back without writing it anywhere history keeps: the text typed in its search box
 * (`createListSearch`) and its page-state filters (`createPageFilters`: a member picked as the owner, a typed phone).
 * SvelteKit's `snapshot` goes into `sessionStorage`, which outlives a sign-out, so the value is never part of it: it
 * stays in this module's memory under an opaque key, and the snapshot is only that key (CLAUDE.md rule 10).
 *
 * An entry belongs to the person who made it and to the list it was made on: a restore by anyone else, or on another
 * list, gets nothing. Another person signing in on the tab drops every entry of the one before. A full page load (the
 * sign-out path) empties the memory.
 */
import { page } from '$app/state';
import { SvelteMap } from 'svelte/reactivity';

type Entry = { personId: string; list: string; value: unknown };

/** Plain memory (nothing renders from it): read only when a snapshot is captured or restored. */
const entries = new SvelteMap<string, Entry>();
/** A tab that hops through many lists keeps no more than this many remembered entries. */
const MAX_ENTRIES = 50;

function currentPersonId(): string | null {
	const data = page.data as { capabilities?: { person_id?: string } } | undefined;
	return data?.capabilities?.person_id ?? null;
}

/** Another person is signed in on this tab now: what the earlier one left is dropped. */
function dropOthers(personId: string | null) {
	for (const [key, entry] of entries) if (entry.personId !== personId) entries.delete(key);
}

export interface PersonMemory<V> {
	/** SvelteKit's `capture`: keeps `value` (when there is one and a person is signed in) and returns the opaque key. */
	capture(value: V | undefined): string;
	/** SvelteKit's `restore`: the value kept under `key` for this person and list, or undefined. */
	recall(key: unknown): V | undefined;
}

/** One snapshot slot of a list: `list` is what it belongs to (the route, or the list's registry key). */
export function createPersonMemory<V>(list: string): PersonMemory<V> {
	return {
		// a key per capture: each history entry of a mounted list keeps its own value (Back to an earlier entry restores
		// that entry's, not the latest); the cap below bounds the memory
		capture(value) {
			const key = crypto.randomUUID();
			const personId = currentPersonId();
			dropOthers(personId);
			if (personId && value !== undefined) {
				entries.set(key, { personId, list, value });
				if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value as string);
			}
			return key;
		},
		// history written by another build may hold anything: only a key we handed out resolves
		recall(restored) {
			const personId = currentPersonId();
			dropOthers(personId);
			const entry = typeof restored === 'string' ? entries.get(restored) : undefined;
			return entry && entry.personId === personId && entry.list === list
				? (entry.value as V)
				: undefined;
		}
	};
}
