/**
 * Gateway for receivables and cheques (`/v1/orders/receivables`, `/v1/orders/invoices/{id}/...`, `/v1/orders/cheques`).
 * Components never call it: they go through `queries.ts`. Every answer is parsed against Go's generated contract.
 *
 * A write answers the record exactly as `GET` would (200), or `204` when the caller may write but not read it
 * (ADR 0074): those return `T | null`. A record outside the caller's lead scope is 404 on reads AND writes
 * (ADR 0075/0076), before any 409 or 422.
 */
import type { ChequeUndoStep } from './view-models.ts';
import { commandHeader } from '#lib/api/command-header.ts';
import { api, type CreatedId } from '#lib/api/bff-client.ts';
import { requestExport, type ExportFormat } from '#lib/api/export-jobs.ts';
import {
	cursorQuery,
	fetchEveryPage,
	MAX_PAGE_SIZE,
	toPage,
	type CursorParams,
	type Page
} from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	type ListDepositSlipsParams,
	chequeSchema,
	createdIdSchema,
	customerStatementSchema,
	depositSlipSchema,
	listChequesResponseSchema,
	listDepositSlipsResponseSchema,
	listOrdersResponseSchema,
	listReceivablesResponseSchema,
	openingCreditNoteResponseSchema,
	openingReceivableSchema,
	receivableDetailSchema,
	receivableSchema,
	recordChequeSeriesResponseSchema,
	type BounceChequeBody,
	type ChangeDueDateBody,
	type ChequeDto,
	type CreateDepositSlipBody,
	type DepositSlipDto,
	type FillOpeningBillNumberBody,
	type ListChequesParams,
	type ListReceivablesParams,
	type LogReminderBody,
	type OpeningReceivable,
	type OpeningReturnBody,
	type OrderOfCustomer,
	type ReceivableDetail,
	type ReceivableDto,
	type RecordChequeBody,
	type RecordChequeSeriesBody,
	type ReturnChequeBody,
	type SetChequeAllocationsBody,
	type SetSlipChequesBody,
	type SlipDayBody
} from './schemas';

export const getCustomerStatement = (
	customerLeadId: string,
	period: { from: string; to: string },
	signal?: AbortSignal
) =>
	api.get(`/v1/orders/customers/${seg(customerLeadId)}/statements`, customerStatementSchema, {
		query: period,
		signal
	});

// ── Receivables ─────────────────────────────────────────────────────

export async function listReceivables(
	params: ListReceivablesParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<ReceivableDto, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/orders/receivables', listReceivablesResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

export const getReceivable = (invoiceId: string, signal?: AbortSignal): Promise<ReceivableDetail> =>
	api.get(`/v1/orders/receivables/${seg(invoiceId)}`, receivableDetailSchema, { signal });

/** One opening receivable (owed before LeadKart) with its payments: its own resource, never an invoice's. */
export const getOpeningReceivable = (
	id: string,
	signal?: AbortSignal
): Promise<OpeningReceivable> =>
	api.get(`/v1/orders/opening-receivables/${seg(id)}`, openingReceivableSchema, { signal });

/**
 * Adds the number of an opening bill an import landed without one (lane OA): fill-only, gated on importing Open bills.
 * Answers the opening as its GET, or null on a 204 (the caller may write it, not read it).
 */
export const fillOpeningReceivableBillNumber = (
	id: string,
	req: FillOpeningBillNumberBody
): Promise<OpeningReceivable | null> =>
	api.patchResource(`/v1/orders/opening-receivables/${seg(id)}`, req, openingReceivableSchema);

/**
 * Cancels a wrongly imported opening balance while no money has moved on it, else 409 `opening_receivable_settled`.
 * Answers the opening as its GET, or null on a 204.
 */
export const cancelOpeningReceivable = (
	id: string,
	reason: string,
	commandId: string
): Promise<OpeningReceivable | null> =>
	api.postResource(
		`/v1/orders/opening-receivables/${seg(id)}/cancellations`,
		{ reason },
		openingReceivableSchema,
		{ headers: commandHeader(commandId) }
	);

/** Goods returned against an opening bill (PBI-20): a credit note that takes the packs back into Stock. */
export const mintOpeningCreditNote = (id: string, req: OpeningReturnBody, commandId: string) =>
	api.postResource(
		`/v1/orders/opening-receivables/${seg(id)}/credit-notes`,
		req,
		openingCreditNoteResponseSchema,
		{ headers: commandHeader(commandId) }
	);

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
): Promise<Page<ChequeDto, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/orders/cheques', listChequesResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

export const getCheque = (id: string, signal?: AbortSignal): Promise<ChequeDto> =>
	api.get(`/v1/orders/cheques/${seg(id)}`, chequeSchema, { signal });

/** Logs a cheque the day it arrives: 201 with the cheque, 201 `{ id }` (the caller may not read it back) or null. */
export const recordCheque = (
	req: RecordChequeBody,
	commandId: string
): Promise<ChequeDto | CreatedId | null> =>
	api.createResource('/v1/orders/cheques', req, chequeSchema, {
		headers: commandHeader(commandId)
	});

/** Logs the several post-dated cheques of one drawer in ONE transaction (any refused cheque refuses the set): 201 `{ ids }`. */
export const recordChequeSeries = (req: RecordChequeSeriesBody) =>
	api.postJson('/v1/orders/cheque-series', req, recordChequeSeriesResponseSchema);

/**
 * Replaces what a cheque pays. After clearance Go takes only the lines it already has plus new ones on other orders
 * (`cheque_allocation_fixed`), and writes each new line's payment at once.
 */
export const setChequeAllocations = (
	id: string,
	req: SetChequeAllocationsBody
): Promise<ChequeDto | null> =>
	api.putResource(`/v1/orders/cheques/${seg(id)}/allocations`, req, chequeSchema);

// One step of the cheque's life each; each answers the cheque, or null on a 204.

export const depositCheque = (id: string, commandId: string): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/deposits`, {}, chequeSchema, {
		headers: commandHeader(commandId)
	});
export const clearCheque = (id: string, commandId: string): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/clearances`, {}, chequeSchema, {
		headers: commandHeader(commandId)
	});
export const representCheque = (id: string, commandId: string): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/representations`, {}, chequeSchema, {
		headers: commandHeader(commandId)
	});
/** Take back a deposit, clearance or settlement recorded by mistake: Go keeps the row and records why. */
export const undoChequeStep = (
	id: string,
	step: ChequeUndoStep,
	req: { reason: string },
	commandId: string
): Promise<ChequeDto | null> =>
	api.postResource(
		// one literal path per step, so the route contract test reads all three
		step === 'deposit'
			? `/v1/orders/cheques/${seg(id)}/deposit-reversals`
			: step === 'clearance'
				? `/v1/orders/cheques/${seg(id)}/clearance-reversals`
				: `/v1/orders/cheques/${seg(id)}/settlement-reversals`,
		req,
		chequeSchema,
		{
			headers: commandHeader(commandId)
		}
	);
export const bounceCheque = (
	id: string,
	req: BounceChequeBody,
	commandId: string
): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/bounces`, req, chequeSchema, {
		headers: commandHeader(commandId)
	});
export const returnCheque = (
	id: string,
	req: ReturnChequeBody,
	commandId: string
): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/returns`, req, chequeSchema, {
		headers: commandHeader(commandId)
	});
export const sendChequeNotice = (
	id: string,
	req: { sent_on: string; served_on?: string }
): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/notices`, req, chequeSchema);
export const settleCheque = (id: string, commandId: string): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/settlements`, {}, chequeSchema, {
		headers: commandHeader(commandId)
	});
/** Records the Section 138 complaint (`filed_on` blank is the business day). */
export const fileChequeComplaint = (
	id: string,
	req: { filed_on?: string }
): Promise<ChequeDto | null> =>
	api.postResource(`/v1/orders/cheques/${seg(id)}/complaints`, req, chequeSchema);

/** The orders of a customer that have not paid their token yet: what a token cheque can be allocated to. */
export function listTokenOrders(
	customerLeadId: string,
	signal?: AbortSignal
): Promise<OrderOfCustomer[]> {
	return fetchEveryPage(
		async (cursor) =>
			toPage(
				await api.get('/v1/orders/orders', listOrdersResponseSchema, {
					query: {
						status: 'quotation_approved',
						customer_lead_id: customerLeadId,
						...cursorQuery({ cursor, page_size: MAX_PAGE_SIZE })
					},
					signal
				}),
				'items'
			),
		{ signal }
	);
}

// ── Deposit slips (accounts' own documents: `orders.cheques.reconcile`) ──

export async function listDepositSlips(
	params: ListDepositSlipsParams & CursorParams = {},
	signal?: AbortSignal
): Promise<Page<DepositSlipDto, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/orders/deposit-slips', listDepositSlipsResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

export const getDepositSlip = (id: string, signal?: AbortSignal): Promise<DepositSlipDto> =>
	api.get(`/v1/orders/deposit-slips/${seg(id)}`, depositSlipSchema, { signal });

export const createDepositSlip = (
	req: CreateDepositSlipBody
): Promise<DepositSlipDto | CreatedId | null> =>
	api.createResource('/v1/orders/deposit-slips', req, depositSlipSchema);

/** Replaces the cheques of a DRAFT slip (409 once it is deposited); answers the slip, or null on a 204. */
export const setSlipCheques = (
	id: string,
	req: SetSlipChequesBody
): Promise<DepositSlipDto | null> =>
	api.putResource(`/v1/orders/deposit-slips/${seg(id)}/cheques`, req, depositSlipSchema);

/** Deposits the slip and every cheque on it in one transaction. */
export const depositSlip = (
	id: string,
	req: SlipDayBody,
	commandId: string
): Promise<DepositSlipDto | null> =>
	api.postResource(`/v1/orders/deposit-slips/${seg(id)}/deposits`, req, depositSlipSchema, {
		headers: commandHeader(commandId)
	});

/** Clears every still-deposited cheque on the slip but the excepted ones. */
export const clearSlip = (
	id: string,
	req: SlipDayBody,
	commandId: string
): Promise<DepositSlipDto | null> =>
	api.postResource(`/v1/orders/deposit-slips/${seg(id)}/clearances`, req, depositSlipSchema, {
		headers: commandHeader(commandId)
	});

/** The Due list's filters and sort, as a file (W1 exports). */
export const exportReceivables = (params: ListReceivablesParams, format: ExportFormat) =>
	requestExport('/v1/orders/receivables/export', { ...params, format });

// ── Lists as files (ADR 0094): the list's own filters and the format; Go ignores the sort. ──

export const exportCheques = (filters: object, format: ExportFormat) =>
	requestExport('/v1/orders/cheques/export', { ...filters, format });

export const exportDepositSlips = (filters: object, format: ExportFormat) =>
	requestExport('/v1/orders/deposit-slips/export', { ...filters, format });
