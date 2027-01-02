/**
 * Dispatch (consignment notes) as Go sends them: the generated contract, unchanged. A note is the shipping slot of
 * one packed order; it moves `pending` -> `dispatching` -> `dispatched` -> `in_transit` -> `delivered`, or ends `failed`;
 * a dispatch that Go's saga refused is `dispatch_failed` and may be pressed again (X4E-4).
 */
import { z } from 'zod';
import type { CursorParams } from '#lib/api/pagination.ts';
import { optionalText, requiredText } from '#lib/api/form-field-rules.ts';
import {
	AmendShipmentRequest,
	BulkDispatchResponse,
	ConsignmentNoteDto,
	type CorrectStatusRequest,
	ListConsignmentNotesResponse,
	MarkDispatchedRequest,
	MarkFailedRequest,
	RecordEwayBillRequest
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

/** Carrier and docket as they should read, and why (Go: `AmendShipmentRequest`). */
export const amendShipmentSchema = AmendShipmentRequest.extend({
	carrier_name: requiredText(200),
	docket_number: requiredText(100),
	reason: requiredText(1000)
});
export type AmendShipmentBody = z.input<typeof AmendShipmentRequest>;
export type CorrectStatusBody = z.input<typeof CorrectStatusRequest>;

// Go drops spaces and upper-cases the codes before it checks them, so the form accepts them as typed
const ewayCode = (shape: RegExp) => (v: string) => shape.test(v.replace(/\s/g, '').toUpperCase());

/** The e-way bill as generated on the government portal: vehicle and transporter may be left blank. */
export const recordEwayBillSchema = RecordEwayBillRequest.extend({
	number: z.string().refine(ewayCode(/^\d{12}$/), 'form.errors.ewayNumber'),
	date: z.string().min(1, 'form.required'),
	valid_until: z.string().min(1, 'form.required'),
	vehicle_number: z.string().refine(ewayCode(/^([A-Z0-9]{4,15})?$/), 'form.errors.vehicleNumber'),
	transporter_id: z.string().refine(ewayCode(/^([0-9A-Z]{15})?$/), 'form.errors.transporterId'),
	transporter_name: optionalText(120)
}).refine((v) => !v.valid_until || v.valid_until >= v.date, {
	path: ['valid_until'],
	message: 'form.errors.validBeforeDate'
});
export type RecordEwayBillBody = z.input<typeof RecordEwayBillRequest>;

/**
 * `GET /dispatch/consignment-notes?status=&cursor=&page_size=`: the keyset page of the notes the caller may work.
 * Without `order_id` Go answers this list (C-3); with it, the one note of that order.
 */
export const listConsignmentNotesResponseSchema = ListConsignmentNotesResponse;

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
	eway?: 'missing' | 'recorded';
}
