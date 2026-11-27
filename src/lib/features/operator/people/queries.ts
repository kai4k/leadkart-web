/**
 * TanStack Query hooks for the operator people surface.
 */
import { createQuery } from '@tanstack/svelte-query';
import * as api from './api';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import type { SearchPersonHit } from '#lib/features/search/schemas.ts';

// ── Query key factory ──────────────────────────────────────────────

const peopleKeys = {
	all: ['persons'] as const,
	search: (q: string) => [...peopleKeys.all, 'search', q] as const,
	detail: (id: string) => [...peopleKeys.all, 'detail', id] as const,
	memberships: (id: string) => [...peopleKeys.all, 'memberships', id] as const
};

// ── Query hooks ────────────────────────────────────────────────────

/** What the search box may send: Go reads 2 to 100 characters of `q`. */
export const PERSON_SEARCH_MIN = 2;

/**
 * The people a search found, read as the list pane reads a list. Go searches, it does not list: ONE page that says
 * it is the last (20 hits at most), switched off until there are two characters to ask with. `partial` carries
 * Go's "gave up at its time limit" so a list that came back short is never read as "nobody matches".
 */
export function personsList(getQuery: () => string): InfiniteList<SearchPersonHit> {
	return createInfiniteList<SearchPersonHit>({
		queryKey: () => peopleKeys.search(getQuery()),
		queryFn: async ({ signal }) => {
			const found = await api.searchPersons(getQuery(), signal);
			return { items: found.persons, has_more: false, partial: found.has_partial };
		},
		enabled: () => getQuery().length >= PERSON_SEARCH_MIN
	});
}

/** Single person by ID, created once: the id is read each time the query runs (platform.users.view). */
export function personDetailQuery(personId: () => string) {
	return createQuery(() => ({
		queryKey: peopleKeys.detail(personId()),
		queryFn: ({ signal }) => api.getPerson(personId(), signal),
		enabled: Boolean(personId())
	}));
}

/** Cross-tenant memberships for a person, created once — operator-scoped. */
export function personMembershipsQuery(personId: () => string) {
	return createQuery(() => ({
		queryKey: peopleKeys.memberships(personId()),
		queryFn: ({ signal }) => api.listPersonMemberships(personId(), signal),
		enabled: Boolean(personId())
	}));
}

// ── Mutation hooks ─────────────────────────────────────────────────

/** Globally suspend a person across all tenants. inlineErrors: the dialog shows the failure. */
export function globalSuspendMutation() {
	return createResourceMutation({
		fn: ({ id, reason }: { id: string; reason: string }) => api.globalSuspend(id, { reason }),
		// the answer is the person as GET returns it (ADR 0074); a 204 re-reads it
		writes: ({ id }, person) => [[peopleKeys.detail(id), person]],
		invalidate: () => [],
		successToast: 'Person globally suspended',
		inlineErrors: true
	});
}

/** Lift an existing global suspension. */
export function liftGlobalSuspensionMutation() {
	return createResourceMutation({
		fn: (id: string) => api.liftGlobalSuspension(id),
		writes: (id, person) => [[peopleKeys.detail(id), person]],
		invalidate: () => [],
		successToast: 'Suspension lifted'
	});
}
