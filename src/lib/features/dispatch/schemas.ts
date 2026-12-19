/**
 * Dispatch (consignment notes) as Go sends them: the generated contract, unchanged. A note is the shipping slot of
 * one packed order; it moves `pending` -> `dispatching` -> `dispatched` -> `in_transit` -> `delivered`, or ends `failed`;
 * a dispatch that Go's saga refused is `dispatch_failed` and may be pressed again (X4E-4).
 */
import { z } from 'zod';
import type { CursorParams } from '#lib/api/pagination.ts';
import { requiredText } from '#lib/api/request-schema.ts';
import {
	BulkDispatchResponse,
	ConsignmentNoteDto,
	ListConsignmentNotesResponse,
	MarkDispatchedRequest,
	MarkFailedRequest
} from '#lib/api/generated/contract/dispatch.ts';

export const consignmentNoteSchema = ConsignmentNoteDto;
export type ConsignmentNote = z.output<typeof consignmentNoteSchema>;
export type ConsignmentStatus = ConsignmentNote['status'];

/** The statuses in the order a note walks them: the list's filter chips and the detail's stepper. */
export const CONSIGNMENT_STATUSES = [
	'pending',
	'dispatching',
	'dispatch_failed',
	'dispatched',
	'in_transit',
	'delivered',
	'failed'
] as const satisfies readonly ConsignmentStatus[];

/** `docket_number` is required to dispatch (Go: `MarkDispatchedRequest`). */
export const markDispatchedSchema = MarkDispatchedRequest.extend({
	docket_number: requiredText(100)
});

/** `reason` is required to fail a note; Go refuses over 1000 characters (`reason_too_long`). */
export const markFailedSchema = MarkFailedRequest.extend({ reason: requiredText(1000) });

/**
 * `GET /dispatch/consignment-notes?status=&cursor=&page_size=`: the keyset page of the notes the caller may work.
 * Without `order_id` Go answers this list (C-3); with it, the one note of that order.
 */
export const listConsignmentNotesResponseSchema = ListConsignmentNotesResponse.extend({
	// Go answers the sort it applied; its spec names only the default as the value
	sort: z.string().optional()
});

/** `POST /dispatch/consignment-notes/dispatches`: how many were accepted, and which were left out, by code. */
export const bulkDispatchResponseSchema = BulkDispatchResponse;
export type BulkDispatchResult = z.output<typeof bulkDispatchResponseSchema>;
export type BulkDispatchSkipCode = BulkDispatchResult['skipped'][number]['code'];
export type BulkDispatchRow = { consignment_note_id: string; docket_number: string };

/**
 * The docket of each ticked note, keyed by the note's id: every one is required, as on a single dispatch. The keys are
 * whatever the form holds, so the one schema serves any selection (a form reads its schema once).
 */
export const bulkDispatchSchema = z.object({}).catchall(requiredText(100));

export interface ListNotesParams extends CursorParams {
	status?: ConsignmentStatus;
	sort?: string;
	carrier?: string[];
	failure_reason?: string[];
	created_from?: string;
	created_to?: string;
	dispatched_from?: string;
	dispatched_to?: string;
	owner?: string[];
	team?: string;
	docket?: string;
	customer?: string;
}
