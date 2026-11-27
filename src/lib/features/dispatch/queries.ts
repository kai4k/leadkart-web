/**
 * TanStack Query hooks for dispatch. A transition answers the note as GET returns it (written into the detail), or
 * 204 (the detail is re-read); every list is re-read either way, and an order's own view follows its note.
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { ConsignmentNote, ConsignmentStatus } from './schemas';

const dispatchKeys = {
	all: queryRoots.dispatch,
	lists: () => [...dispatchKeys.all, 'list'] as const,
	list: (status: ConsignmentStatus | undefined) =>
		[...dispatchKeys.lists(), status ?? 'all'] as const,
	detail: (id: string) => [...dispatchKeys.all, 'detail', id] as const
};

/** Every page of the notes in the caller's scope, loaded as the list scrolls; `getStatus` is read reactively. */
export function consignmentNotesList(
	getStatus: () => ConsignmentStatus | undefined = () => undefined
): InfiniteList<ConsignmentNote> {
	return createInfiniteList<ConsignmentNote>({
		queryKey: () => dispatchKeys.list(getStatus()),
		queryFn: ({ cursor, signal }) =>
			api.listConsignmentNotes({ status: getStatus(), cursor }, signal)
	});
}

export function consignmentNoteQuery(getId: () => string) {
	return createQuery(() => {
		const id = getId();
		return {
			queryKey: dispatchKeys.detail(id),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.getConsignmentNote(id, signal),
			enabled: Boolean(id)
		};
	});
}

/**
 * What every transition changes: the note's detail (the answer, or a re-read after a 204), the lists, its order (Go
 * moves it along) and the stock (dispatching deducts the order's stock in the same transaction, ADR 0072).
 */
const transitionCache = {
	writes: (id: string, note: unknown) => [[dispatchKeys.detail(id), note]] as const,
	invalidate: () => [dispatchKeys.lists(), queryRoots.orders, queryRoots.inventory]
};

export function markDispatchedMutation() {
	return createResourceMutation({
		fn: ({ id, docket }: { id: string; docket: string }) => api.markDispatched(id, docket),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: transitionCache.invalidate,
		successToast: 'Marked dispatched',
		inlineErrors: true
	});
}

export function markInTransitMutation() {
	return createResourceMutation({
		fn: (id: string) => api.markInTransit(id),
		writes: (id, note) => transitionCache.writes(id, note),
		invalidate: transitionCache.invalidate,
		successToast: 'Marked in transit'
	});
}

export function markDeliveredMutation() {
	return createResourceMutation({
		fn: (id: string) => api.markDelivered(id),
		writes: (id, note) => transitionCache.writes(id, note),
		invalidate: transitionCache.invalidate,
		successToast: 'Marked delivered'
	});
}

export function markFailedMutation() {
	return createResourceMutation({
		fn: ({ id, reason }: { id: string; reason: string }) => api.markFailed(id, reason),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: transitionCache.invalidate,
		successToast: 'Marked failed',
		inlineErrors: true
	});
}
