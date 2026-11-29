/**
 * Gateway for receivables and cheques (`/v1/orders/receivables`, `/v1/orders/invoices/{id}/...`, `/v1/orders/cheques`).
 * Components never call it: they go through `queries.ts`. Every answer is parsed against Go's generated contract.
 *
 * A write answers the record exactly as `GET` would (200), or `204` when the caller may write but not read it
 * (ADR 0074): those return `T | null`. A record outside the caller's lead scope is 404 on reads AND writes
 * (ADR 0075/0076), before any 409 or 422.
 */
import { api } from '#lib/api/client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	chequeSchema,
	createdIdSchema,
	listChequesResponseSchema,
	listReceivablesResponseSchema,
	receivableDetailSchema,
	receivableSchema,
	type BounceChequeBody,
	type ChangeDueDateBody,
	type ChequeDto,
	type ListChequesParams,
	type ListReceivablesParams,
	type LogReminderBody,
	type ReceivableDetail,
	type ReceivableDto,
	type RecordChequeBody,
	type ReturnChequeBody
} from './schemas';

// ── Receivables ─────────────────────────────────────────────────────

export async function listReceivables(
	params: ListReceivablesParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<ReceivableDto>> {
	const { cursor, page_size, ...filters } = params;
	return toPage(
		await api.get('/v1/orders/receivables', listReceivablesResponseSchema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal
		}),
		'items'
	);
}

export const getReceivable = (invoiceId: string, signal?: AbortSignal): Promise<ReceivableDetail> =>
	api.get(`/v1/orders/receivables/${seg(invoiceId)}`, receivableDetailSchema, { signal });

/** Moves the CURRENT due date (the printed one never changes); answers the receivable, or null on a 204. */
export const changeDueDate = (
	invoiceId: string,
	req: ChangeDueDateBody
): Promise<ReceivableDto | null> =>
	api.postResource(`/v1/orders/invoices/${seg(invoiceId)}/due-date-changes`, req, receivableSchema);

/** Logs a reminder sent to the customer: 201 `{ id }`. */
export const logReminder = (invoiceId: string, req: LogReminderBody) =>
	api.postJson(`/v1/orders/invoices/${seg(invoiceId)}/reminders`, req, createdIdSchema);

// ── Cheques ─────────────────────────────────────────────────────────

export async function listCheques(
	params: ListChequesParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<ChequeDto>> {
	const { cursor, page_size, ...filters } = params;
	return toPage(
		await api.get('/v1/orders/cheques', listChequesResponseSchema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal
		}),
		'items'
	);
}

export const getCheque = (id: string, signal?: AbortSignal): Promise<ChequeDto> =>
	api.get(`/v1/orders/cheques/${seg(id)}`, chequeSchema, { signal });

/** Logs a cheque the day it arrives: 201 with the cheque (or null when the caller may not read it back). */
export const recordCheque = (req: RecordChequeBody): Promise<ChequeDto | null> =>
	api.postResource('/v1/orders/cheques', req, chequeSchema);

// One step of the cheque's life each; each answers the cheque, or null on a 204.

export const depositCheque = (id: string): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/deposits`, {}, chequeSchema);
export const clearCheque = (id: string): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/clearances`, {}, chequeSchema);
export const representCheque = (id: string): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/representations`, {}, chequeSchema);
export const bounceCheque = (id: string, req: BounceChequeBody): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/bounces`, req, chequeSchema);
export const returnCheque = (id: string, req: ReturnChequeBody): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/returns`, req, chequeSchema);
export const sendChequeNotice = (
	id: string,
	req: { sent_on: string; served_on?: string }
): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/notices`, req, chequeSchema);
export const settleCheque = (id: string): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/settlements`, {}, chequeSchema);
