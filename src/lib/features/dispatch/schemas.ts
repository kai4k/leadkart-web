/**
 * Dispatch (consignment notes) as Go sends them: the generated contract, unchanged. A note is the shipping slot of
 * one packed order; it moves `pending` -> `dispatched` -> `in_transit` -> `delivered`, or ends `failed`.
 */
import { z } from 'zod';
import { requiredText } from '#lib/api/request-schema.ts';
import {
	ConsignmentNoteDto,
	MarkDispatchedRequest,
	MarkFailedRequest
} from '#lib/api/generated/index.ts';

export const consignmentNoteSchema = ConsignmentNoteDto;
export type ConsignmentNote = z.output<typeof consignmentNoteSchema>;
export type ConsignmentStatus = ConsignmentNote['status'];

/** The statuses in the order a note walks them: the list's filter chips and the detail's stepper. */
export const CONSIGNMENT_STATUSES = [
	'pending',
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
 * TODO(go-contract: C-3): Go serves only the note of one order today; this list is drafted in contract-requests.md.
 */
export const listConsignmentNotesResponseSchema = z.object({
	items: z.array(consignmentNoteSchema),
	has_more: z.boolean(),
	next_cursor: z.string().optional()
});
