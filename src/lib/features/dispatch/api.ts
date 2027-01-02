/**
 * Gateway for dispatch (`/v1/dispatch/consignment-notes`). Types and Zod come from the generated contract.
 * A transition answers the note as GET returns it (200), or 204 (`null`) when the caller may not read it (ADR 0074).
 * HTTP shape and parse only: no business logic, no state.
 */
import { commandHeader } from '#lib/api/command-header.ts';
import { api } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	bulkDispatchResponseSchema,
	consignmentNoteSchema,
	listConsignmentNotesResponseSchema,
	type AmendShipmentBody,
	type BulkDispatchResult,
	type BulkDispatchRow,
	type ConsignmentNote,
	type CorrectStatusBody,
	type ListNotesParams,
	type RecordEwayBillBody
} from './schemas';

/**
 * One keyset page of consignment notes in the caller's orders scope (ADR 0076 N-9); the answer says which sort it used.
 */
export async function listConsignmentNotes(
	params: ListNotesParams = {},
	signal?: AbortSignal
): Promise<Page<ConsignmentNote, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/dispatch/consignment-notes', listConsignmentNotesResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

/** Many dispatches asked at once, one docket each; a note that cannot go is skipped by code. */
export function bulkDispatch(
	rows: BulkDispatchRow[],
	commandId: string
): Promise<BulkDispatchResult> {
	return api.postJson(
		'/v1/dispatch/consignment-notes/dispatches',
		{ consignment_notes: rows },
		bulkDispatchResponseSchema,
		{ headers: { 'X-Command-Id': commandId }, resendSafe: true }
	);
}

export function getConsignmentNote(id: string, signal?: AbortSignal): Promise<ConsignmentNote> {
	return api.get(`/v1/dispatch/consignment-notes/${seg(id)}`, consignmentNoteSchema, { signal });
}

/** `pending` -> `dispatched`: captures the docket and, in one transaction, deducts the order's stock (ADR 0072). */
export function markDispatched(
	id: string,
	docketNumber: string,
	commandId: string
): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/dispatch`,
		{ docket_number: docketNumber },
		consignmentNoteSchema,
		{ headers: commandHeader(commandId) }
	);
}

/** `failed` -> `dispatched` on the same invoice; Go answers 409 once any goods are back on a credit note. */
export function redispatch(
	id: string,
	docketNumber: string,
	commandId: string
): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/redispatch`,
		{ docket_number: docketNumber },
		consignmentNoteSchema,
		{ headers: commandHeader(commandId) }
	);
}

/** Corrects the carrier or docket of a consignment that has left; audited, with the reason. */
export function amendShipment(
	id: string,
	body: AmendShipmentBody,
	commandId: string
): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/shipment-amendments`,
		body,
		consignmentNoteSchema,
		{ headers: commandHeader(commandId) }
	);
}

/** Takes a wrongly marked status back one step; Go answers 409 once goods are back on a credit note. */
export function correctStatus(
	id: string,
	body: CorrectStatusBody,
	commandId: string
): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/status-corrections`,
		body,
		consignmentNoteSchema,
		{ headers: commandHeader(commandId) }
	);
}

/** Records or replaces the note's e-way bill; Go answers 409 `note_closed` on a finished note. */
export function recordEwayBill(
	id: string,
	body: RecordEwayBillBody
): Promise<ConsignmentNote | null> {
	return api.putResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/eway-bills`,
		body,
		consignmentNoteSchema
	);
}

/** `dispatched` -> `in_transit`. */
export function markInTransit(id: string, commandId: string): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/in-transit`,
		{},
		consignmentNoteSchema,
		{ headers: commandHeader(commandId) }
	);
}

/** `in_transit` -> `delivered` (terminal; Go moves the order to `delivered`, and completing it is the Orders step). */
export function markDelivered(id: string, commandId: string): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/delivered`,
		{},
		consignmentNoteSchema,
		{ headers: commandHeader(commandId) }
	);
}

/** Terminal failure, with the reason Go requires. */
export function markFailed(
	id: string,
	reason: string,
	commandId: string
): Promise<ConsignmentNote | null> {
	return api.postResource(
		`/v1/dispatch/consignment-notes/${seg(id)}/failed`,
		{ reason },
		consignmentNoteSchema,
		{ headers: commandHeader(commandId) }
	);
}
