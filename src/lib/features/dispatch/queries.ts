/**
 * TanStack Query hooks for dispatch. A transition answers the note as GET returns it (written into the detail), or
 * 204 (the detail is re-read); every list is re-read either way, and an order's own view follows its note. Dispatching
 * is a saga (X4E-4): the press answers `dispatching`, the open detail is read again until the note settles, and the
 * settle re-reads what the outcome moved (the order and the stock).
 */
import type { QueryClient } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import { createSettlingQuery } from '#lib/api/settling.ts';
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
		read: () => ({
			queryKey: dispatchKeys.list(getStatus()),
			queryFn: ({ cursor, signal }) =>
				api.listConsignmentNotes({ status: getStatus(), cursor }, signal)
		})
	});
}

/**
 * The note's detail. While Go's saga is dispatching it, the note is read again, less often each time (a note that
 * settles stops the poll); a read that finds another status re-reads the lists, its order and the stock.
 */
export const consignmentNoteQuery = (getId: () => string) =>
	createSettlingQuery<ConsignmentNote>({
		getId,
		queryKey: dispatchKeys.detail,
		read: (id, signal) => api.getConsignmentNote(id, signal),
		statusOf: (note) => note.status,
		isMoving: (note) => note?.status === 'dispatching',
		onSettle: dispatchSettled
	});

/**
 * What every transition changes: the note's detail (the answer, or a re-read after a 204), the lists, and its order
 * (Go moves it along): the order lists and that one order's detail (every cached order when a 204 leaves it unknown).
 */
const transitionCache = {
	writes: (id: string, note: unknown) => [[dispatchKeys.detail(id), note]] as const,
	invalidate: (note: ConsignmentNote | null) => [
		dispatchKeys.lists(),
		sharedKeys.orderLists(),
		note ? sharedKeys.order(note.order_id) : sharedKeys.orders()
	]
};

/**
 * The stock a dispatched order leaves: the product lists and what is cached under a product (detail, batches, ledger).
 * It moves when the saga settles, not on the press.
 */
const stockCache = () => [
	sharedKeys.productLists(),
	sharedKeys.products(),
	sharedKeys.batchLedgers()
];

/** A note's status changed under an open detail (the saga settled): re-read the lists, its order and the stock. */
export function dispatchSettled(qc: QueryClient, note: ConsignmentNote): void {
	for (const queryKey of [...transitionCache.invalidate(note), ...stockCache()])
		void qc.invalidateQueries({ queryKey });
}

export function markDispatchedMutation() {
	return createResourceMutation({
		fn: ({ id, docket }: { id: string; docket: string }) => api.markDispatched(id, docket),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: (_vars, note) => transitionCache.invalidate(note),
		successToast: 'Dispatching…',
		// a refusal (409 dispatch_in_progress: the note moved meanwhile) leaves the screen stale until it is read again
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)],
		inlineErrors: true
	});
}

export function markInTransitMutation() {
	return createResourceMutation({
		fn: (id: string) => api.markInTransit(id),
		writes: (id, note) => transitionCache.writes(id, note),
		invalidate: (_id, note) => transitionCache.invalidate(note),
		successToast: 'Marked in transit',
		// a note withdrawn meanwhile (409 invalid_status_transition): the screen reads it again and offers nothing
		invalidateOnError: (id) => [dispatchKeys.detail(id)]
	});
}

export function markDeliveredMutation() {
	return createResourceMutation({
		fn: (id: string) => api.markDelivered(id),
		writes: (id, note) => transitionCache.writes(id, note),
		invalidate: (_id, note) => transitionCache.invalidate(note),
		successToast: 'Marked delivered',
		invalidateOnError: (id) => [dispatchKeys.detail(id)]
	});
}

export function markFailedMutation() {
	return createResourceMutation({
		fn: ({ id, reason }: { id: string; reason: string }) => api.markFailed(id, reason),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: (_vars, note) => transitionCache.invalidate(note),
		successToast: 'Marked failed',
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)],
		inlineErrors: true
	});
}
