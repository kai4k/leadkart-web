/**
 * Gateway for dispatch (`/v1/dispatch/consignment-notes`). Types and Zod come from the generated contract.
 * A transition answers the note as GET returns it (200), or 204 (`null`) when the caller may not read it (ADR 0074).
 * HTTP shape and parse only: no business logic, no state.
 */
import { api } from '#lib/api/client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	consignmentNoteSchema,
	listConsignmentNotesResponseSchema,
	type ConsignmentNote,
	type ConsignmentStatus
} from './schemas';

export interface ListNotesParams extends CursorParams {
	status?: ConsignmentStatus;
}

/**
 * One keyset page of consignment notes, newest first, in the caller's orders scope (ADR 0076 N-9).
 * TODO(go-contract: C-3): drafted, not served yet.
 */
export async function listConsignmentNotes(
	params: ListNotesParams = {},
	signal?: AbortSignal
): Promise<Page<ConsignmentNote>> {
	return toPage(
		await api.get('/v1/dispatch/consignment-notes', listConsignmentNotesResponseSchema, {
			query: { status: params.status, ...cursorQuery(params) },
			signal
		}),
		'items'
	);
}

export function getConsignmentNote(id: string, signal?: AbortSignal): Promise<ConsignmentNote> {
	return api.get(`/v1/dispatch/consignment-notes/${seg(id)}`, consignmentNoteSchema, { signal });
}

/** The note of one order (404 `consignment_note_not_found` while the order is not packed, or is out of scope). */
export function getConsignmentNoteOfOrder(
	orderId: string,
	signal?: AbortSignal
): Promise<ConsignmentNote> {
	return api.get('/v1/dispatch/consignment-notes', consignmentNoteSchema, {
		query: { order_id: orderId },
		signal
	});
}

/** `pending` -> `dispatched`: captures the docket and, in one transaction, deducts the order's stock (ADR 0072). */
export function markDispatched(id: string, docketNumber: string): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/dispatch`,
		{ docket_number: docketNumber },
		consignmentNoteSchema
	);
}

/** `dispatched` -> `in_transit`. */
export function markInTransit(id: string): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/in-transit`,
		{},
		consignmentNoteSchema
	);
}

/** `in_transit` -> `delivered` (terminal; the order completes). */
export function markDelivered(id: string): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/delivered`,
		{},
		consignmentNoteSchema
	);
}

/** Terminal failure, with the reason Go requires. */
export function markFailed(id: string, reason: string): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/failed`,
		{ reason },
		consignmentNoteSchema
	);
}
