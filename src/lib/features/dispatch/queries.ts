/**
 * TanStack Query hooks for dispatch. A transition answers the note as GET returns it (written into the detail), or
 * 204 (the detail is re-read); every list is re-read either way, and an order's own view follows its note. Dispatching
 * is a saga (X4E-4): the press answers `dispatching`, the open detail is read again until the note settles, and the
 * settle re-reads what the outcome moved (the order and the stock).
 */
import type { QueryClient } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import { bulkToast } from '#lib/utils/bulk-change-toast.ts';
import { createSettlingQuery } from '#lib/api/settling.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	AmendShipmentBody,
	BulkDispatchSkipCode,
	ConsignmentNote,
	CorrectStatusBody,
	ListNotesParams,
	RecordEwayBillBody
} from './schemas';

const dispatchKeys = {
	all: queryRoots.dispatch,
	lists: () => [...dispatchKeys.all, 'list'] as const,
	list: (params: ListNotesParams) => [...dispatchKeys.lists(), params] as const,
	detail: (id: string) => [...dispatchKeys.all, 'detail', id] as const
};

/** Every page of the notes the params name, loaded as the list scrolls; `getParams` is read reactively. */
export function consignmentNotesList(
	getParams: () => ListNotesParams = () => ({})
): InfiniteList<ConsignmentNote, { sort?: string }> {
	return createInfiniteList<ConsignmentNote, { sort?: string }>({
		read: () => {
			const params = getParams();
			return {
				queryKey: dispatchKeys.list(params),
				queryFn: ({ cursor, signal }) => api.listConsignmentNotes({ ...params, cursor }, signal)
			};
		}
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
		fn: (v: { id: string; docket: string; commandId: string }) =>
			api.markDispatched(v.id, v.docket, v.commandId),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: (_vars, note) => transitionCache.invalidate(note),
		successToast: 'Dispatching…',
		// a refusal (409 dispatch_in_progress: the note moved meanwhile) leaves the screen stale until it is read again
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)],
		inlineErrors: true
	});
}

export function redispatchMutation() {
	return createResourceMutation({
		fn: (v: { id: string; docket: string; commandId: string }) =>
			api.redispatch(v.id, v.docket, v.commandId),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: (_vars, note) => transitionCache.invalidate(note),
		successToast: 'Dispatched again',
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)],
		inlineErrors: true
	});
}

export function markInTransitMutation() {
	return createResourceMutation({
		fn: (v: { id: string; commandId: string }) => api.markInTransit(v.id, v.commandId),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: (_vars, note) => transitionCache.invalidate(note),
		successToast: 'Marked in transit',
		// a note withdrawn meanwhile (409 invalid_status_transition): the screen reads it again and offers nothing
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)]
	});
}

export function markDeliveredMutation() {
	return createResourceMutation({
		fn: (v: { id: string; commandId: string }) => api.markDelivered(v.id, v.commandId),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: (_vars, note) => transitionCache.invalidate(note),
		successToast: 'Marked delivered',
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)]
	});
}

export function markFailedMutation() {
	return createResourceMutation({
		fn: (v: { id: string; reason: string; commandId: string }) =>
			api.markFailed(v.id, v.reason, v.commandId),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: (_vars, note) => transitionCache.invalidate(note),
		successToast: 'Marked failed',
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)],
		inlineErrors: true
	});
}

export function amendShipmentMutation() {
	return createResourceMutation({
		fn: (v: { id: string; body: AmendShipmentBody; commandId: string }) =>
			api.amendShipment(v.id, v.body, v.commandId),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: (_vars, note) => transitionCache.invalidate(note),
		successToast: 'Shipment details corrected',
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)],
		inlineErrors: true
	});
}

/** A delivery taken back reopens the order, which the transition's re-read already covers. */
export function correctStatusMutation() {
	return createResourceMutation({
		fn: (v: { id: string; body: CorrectStatusBody; commandId: string }) =>
			api.correctStatus(v.id, v.body, v.commandId),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: (_vars, note) => transitionCache.invalidate(note),
		successToast: 'Status corrected',
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)],
		inlineErrors: true
	});
}

export function recordEwayBillMutation() {
	return createResourceMutation({
		fn: ({ id, body }: { id: string; body: RecordEwayBillBody }) => api.recordEwayBill(id, body),
		writes: ({ id }, note) => transitionCache.writes(id, note),
		invalidate: () => [dispatchKeys.lists()],
		successToast: 'E-way bill saved',
		invalidateOnError: ({ id }) => [dispatchKeys.detail(id)],
		inlineErrors: true
	});
}

const BULK_SKIP_REASON: Readonly<Record<BulkDispatchSkipCode, string>> = {
	consignment_note_not_found: 'Not found',
	invalid_status_transition: 'No longer waiting to go',
	dispatch_in_progress: 'Already being dispatched',
	missing_field: 'Missing a detail',
	docket_number_too_long: 'Docket number too long',
	docket_number_invalid_characters: 'Docket number has characters that cannot be used',
	invalid_consignment_note: 'Could not be dispatched',
	eway_bill_required: 'Needs an e-way bill',
	invoice_pending: 'Invoice not issued yet',
	internal_error: 'Failed, try again'
};

/** Many notes at once: each is only asked for here, its saga settles it, so the notes and orders are re-read. */
export function bulkDispatchMutation() {
	return createResourceMutation({
		fn: (v: { dockets: Record<string, string>; commandId: string }) =>
			api.bulkDispatch(
				Object.entries(v.dockets).map(([consignment_note_id, docket_number]) => ({
					consignment_note_id,
					docket_number
				})),
				v.commandId
			),
		invalidate: () => [dispatchKeys.all, sharedKeys.orderLists(), sharedKeys.orders()],
		successToast: (_v, data) =>
			bulkToast(
				data.dispatched,
				data.skipped,
				(code) => BULK_SKIP_REASON[code],
				'sent for dispatch'
			),
		successToastVariant: (_v, data) => (data.skipped.length > 0 ? 'warning' : 'success'),
		inlineErrors: true
	});
}
