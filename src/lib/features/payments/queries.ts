/**
 * TanStack Query hooks for the Payments app.
 *
 * Each cheque write answers the cheque (200) or nothing (204, ADR 0074): `createResourceMutation` writes the answer into
 * the cheque's own cache entry (`writes`), re-reads it on a 204, and invalidates the lists that show it. A clearance also
 * writes payments on the orders it paid, so it invalidates the orders and the receivables too.
 */
import type { ChequeUndoStep } from './view-models.ts';
import { createQuery, skipToken } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { fetchEveryPage, MAX_PAGE_SIZE } from '#lib/api/pagination.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createSettlingQuery } from '#lib/api/settling.ts';
import { noteStockAwaited } from '#lib/utils/restock-wait.ts';
import { creditKey } from '#lib/features/credit/index.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	BounceChequeBody,
	ChangeDueDateBody,
	ChequeDto,
	CreateDepositSlipBody,
	DepositSlipDto,
	FillOpeningBillNumberBody,
	ListChequesParams,
	ListDepositSlipsParams,
	ListReceivablesParams,
	LogReminderBody,
	OpeningReturnBody,
	ReceivableDto,
	RecordChequeBody,
	RecordChequeSeriesBody,
	ReturnChequeBody,
	SetChequeAllocationsBody,
	SetSlipChequesBody,
	SlipDayBody
} from './schemas';

const root = queryRoots.payments;

const paymentsKeys = {
	all: root,
	receivableLists: () => [...root, 'receivable-list'] as const,
	receivableList: (p: ListReceivablesParams) => [...paymentsKeys.receivableLists(), p] as const,
	receivable: (id: string) => [...root, 'receivable', id] as const,
	opening: (id: string) => [...root, 'opening', id] as const,
	chequeLists: () => [...root, 'cheque-list'] as const,
	chequeList: (p: ListChequesParams) => [...paymentsKeys.chequeLists(), p] as const,
	cheque: (id: string) => [...root, 'cheque', id] as const,
	tokenOrders: (leadId: string) => [...root, 'token-orders', leadId] as const,
	slipLists: () => [...root, 'slip-list'] as const,
	slipList: (p: ListDepositSlipsParams) => [...paymentsKeys.slipLists(), p] as const,
	slip: (id: string) => [...root, 'slip', id] as const,
	statement: (leadId: string, from: string, to: string) =>
		[...root, 'statement', leadId, from, to] as const
};

// ── Reads ───────────────────────────────────────────────────────────

/** `enabled` holds the request back while the other half of the app is the open one. */
export function receivablesList(
	getParams: () => ListReceivablesParams = () => ({}),
	enabled: () => boolean = () => true
): InfiniteList<ReceivableDto, { sort?: string }> {
	return createInfiniteList<ReceivableDto, { sort?: string }>({
		read: () => ({
			queryKey: paymentsKeys.receivableList(getParams()),
			queryFn: ({ cursor, signal }) => api.listReceivables({ ...getParams(), cursor }, signal)
		}),
		enabled
	});
}

export function chequesList(
	getParams: () => ListChequesParams = () => ({}),
	enabled: () => boolean = () => true
): InfiniteList<ChequeDto, { sort?: string }> {
	return createInfiniteList<ChequeDto, { sort?: string }>({
		read: () => ({
			queryKey: paymentsKeys.chequeList(getParams()),
			queryFn: ({ cursor, signal }) => api.listCheques({ ...getParams(), cursor }, signal)
		}),
		enabled
	});
}

/** A null period holds the request back. Always re-read: a statement is money as of now. */
export function statementQuery(
	getLeadId: () => string,
	getPeriod: () => { from: string; to: string } | null
) {
	return createQuery(() => {
		const leadId = getLeadId();
		const period = getPeriod();
		return {
			queryKey: paymentsKeys.statement(leadId, period?.from ?? '', period?.to ?? ''),
			queryFn: period
				? ({ signal }: { signal: AbortSignal }) => api.getCustomerStatement(leadId, period, signal)
				: skipToken,
			staleTime: 0
		};
	});
}

export function receivableQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: paymentsKeys.receivable(getId()),
		queryFn: ({ signal }) => api.getReceivable(getId(), signal),
		enabled: Boolean(getId())
	}));
}

/** An opening receivable (owed before LeadKart): a receipt on it is an Orders write under the Payments root. */
export function openingReceivableQuery(getId: () => string) {
	// read again while the goods of one of its credit notes are still on their way back into stock
	return createSettlingQuery({
		getId,
		queryKey: paymentsKeys.opening,
		read: (id, signal) => api.getOpeningReceivable(id, signal),
		statusOf: () => undefined,
		isMoving: (r) => r?.credit_notes.some(noteStockAwaited) ?? false,
		onSettle: () => {}
	});
}

export function chequeQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: paymentsKeys.cheque(getId()),
		queryFn: ({ signal }) => api.getCheque(getId(), signal),
		enabled: Boolean(getId())
	}));
}

/**
 * What the Record cheque sheet allocates against is read once while the sheet is open: a refetch under the person's
 * hands (a focus, a stale timer) would move the numbers they are typing into. A write invalidates these keys, so the
 * next opening reads afresh.
 */
const whileOpen = { staleTime: Infinity, refetchOnWindowFocus: false } as const;

/** What one customer owes, oldest due date first: the invoices a new cheque can be allocated to. */
// The three reads below take the customer once, when the options are made, never again inside the request: a refetch
// that starts as the sheet closes (the id is then blank) must not ask Go for "every customer".
export function customerDuesQuery(getLeadId: () => string) {
	return createQuery(() => {
		const lead = getLeadId();
		return {
			queryKey: [...paymentsKeys.receivableLists(), 'of-customer', lead] as const,
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				fetchEveryPage(
					(cursor) =>
						api.listReceivables(
							{ customer_lead_id: lead, page_size: MAX_PAGE_SIZE, cursor },
							signal
						),
					{ signal }
				),
			enabled: Boolean(lead),
			...whileOpen
		};
	});
}

/** The customer's orders still waiting for their token: a token cheque can be allocated to one. */
export function tokenOrdersQuery(getLeadId: () => string) {
	return createQuery(() => {
		const lead = getLeadId();
		return {
			queryKey: paymentsKeys.tokenOrders(lead),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.listTokenOrders(lead, signal),
			enabled: Boolean(lead),
			...whileOpen
		};
	});
}

/** A customer's cheques, every state: what is already promised to a token order is not asked of a new cheque. */
export function customerChequesQuery(getLeadId: () => string) {
	return createQuery(() => {
		const lead = getLeadId();
		return {
			queryKey: [...paymentsKeys.chequeLists(), 'of-customer', lead] as const,
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				fetchEveryPage(
					(cursor) =>
						api.listCheques({ customer_lead_id: lead, page_size: MAX_PAGE_SIZE, cursor }, signal),
					{ signal }
				),
			enabled: Boolean(lead),
			...whileOpen
		};
	});
}

/** What the slip picker offers: in hand and due. Stale ones (past their three months) cannot go to a bank. */
const SLIP_PICKER_PAGE = 50;

/** The cheques in hand that are due and can go on a slip (Go's `to_deposit` view; a page of fifty is a day's slip). */
export function chequesToDepositQuery(enabled: () => boolean) {
	return createQuery(() => ({
		queryKey: [...paymentsKeys.chequeLists(), 'for-slip'] as const,
		queryFn: async ({ signal }) => {
			const page = await api.listCheques(
				{ view: 'to_deposit', page_size: SLIP_PICKER_PAGE },
				signal
			);
			return { items: page.items.filter((c) => c.days_to_stale >= 0), more: page.has_more };
		},
		enabled: enabled()
	}));
}

export function depositSlipsList(
	getParams: () => ListDepositSlipsParams = () => ({}),
	enabled: () => boolean = () => true
): InfiniteList<DepositSlipDto, { sort?: string }> {
	return createInfiniteList<DepositSlipDto, { sort?: string }>({
		read: () => ({
			queryKey: paymentsKeys.slipList(getParams()),
			queryFn: ({ cursor, signal }) => api.listDepositSlips({ ...getParams(), cursor }, signal)
		}),
		enabled
	});
}

export function depositSlipQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: paymentsKeys.slip(getId()),
		queryFn: ({ signal }) => api.getDepositSlip(getId(), signal),
		enabled: Boolean(getId())
	}));
}

// ── Writes ──────────────────────────────────────────────────────────

/**
 * What a clearance, a bounce or a hand-back changes: what the customer owes (receivables), what the orders have
 * received, and the credit account's exposure that the tray and the confirm gate read (the orders root holds the
 * account's key).
 */
const MONEY_KEYS = [
	paymentsKeys.receivableLists(),
	[...root, 'receivable'],
	// the bills a settlement is made against (the open bills, the credits) move with the money
	creditKey('customer'),
	queryRoots.orders
] as const;

/** One step of a slip's life: the slip is written into its entry; the cheque lists and receivables refresh. */
function slipWrite<V extends { id: string }>(
	fn: (vars: V) => Promise<DepositSlipDto | null>,
	successToast: string,
	{ money = false } = {}
) {
	return createResourceMutation({
		fn,
		writes: (v: V, slip) => [[paymentsKeys.slip(v.id), slip]],
		invalidate: () => [
			paymentsKeys.slipLists(),
			paymentsKeys.chequeLists(),
			// the slip's cheques moved (deposited, cleared, taken off): their own pages show it too
			[...root, 'cheque'],
			...(money ? [...MONEY_KEYS] : [])
		],
		successToast,
		inlineErrors: true
	});
}

export const createDepositSlipMutation = () =>
	createResourceMutation({
		fn: (v: { req: CreateDepositSlipBody }) => api.createDepositSlip(v.req),
		invalidate: () => [paymentsKeys.slipLists(), paymentsKeys.chequeLists()],
		successToast: 'Deposit slip made',
		inlineErrors: true
	});
/** A draft's cheques are replaced: the slip answers, and the cheque lists show who is on a slip. */
export const setSlipChequesMutation = () =>
	slipWrite(
		(v: { id: string; req: SetSlipChequesBody }) => api.setSlipCheques(v.id, v.req),
		'Slip changed'
	);
export const depositSlipMutation = () =>
	slipWrite(
		(v: { id: string; commandId: string }) => api.depositSlip(v.id, {}, v.commandId),
		'Slip deposited'
	);
export const clearSlipMutation = () =>
	slipWrite(
		(v: { id: string; req?: SlipDayBody; commandId: string }) =>
			api.clearSlip(v.id, v.req ?? {}, v.commandId),
		'Cheques cleared',
		{ money: true }
	);

/** A due-date change answers the receivable row (Go's list row, without its reminder log), so the detail is re-read. */
export const changeDueDateMutation = () =>
	createResourceMutation({
		fn: (v: { id: string; req: ChangeDueDateBody }) => api.changeDueDate(v.id, v.req),
		invalidate: (v) => [paymentsKeys.receivable(v.id), paymentsKeys.receivableLists()],
		successToast: 'Due date moved',
		inlineErrors: true
	});

/**
 * An opening bill's number, added once: the answer is the opening (its entry is written); the lists that show its
 * number and "Complete your data", which counts it, are re-read.
 */
export const fillOpeningBillNumberMutation = () =>
	createResourceMutation({
		fn: (v: { id: string; req: FillOpeningBillNumberBody }) =>
			api.fillOpeningReceivableBillNumber(v.id, v.req),
		writes: (v, opening) => [[paymentsKeys.opening(v.id), opening]],
		invalidate: () => [paymentsKeys.receivableLists(), queryRoots.completeness],
		successToast: 'Bill number added',
		inlineErrors: true
	});

/** A cancelled opening owes nothing: every list, total and count that held it is re-read. */
export const cancelOpeningReceivableMutation = () =>
	createResourceMutation({
		fn: (v: { id: string; reason: string; commandId: string }) =>
			api.cancelOpeningReceivable(v.id, v.reason, v.commandId),
		writes: (v, opening) => [[paymentsKeys.opening(v.id), opening]],
		invalidate: () => [paymentsKeys.all, queryRoots.orders, queryRoots.completeness],
		successToast: 'Opening balance cancelled',
		inlineErrors: true
	});

/** A return moves stock and what the customer owes, on every screen that shows either. */
export const mintOpeningCreditNoteMutation = () =>
	createResourceMutation({
		fn: (v: { id: string; req: OpeningReturnBody; commandId: string }) =>
			api.mintOpeningCreditNote(v.id, v.req, v.commandId),
		invalidate: () => [paymentsKeys.all, queryRoots.orders, queryRoots.inventory],
		successToast: (_v, r) => (r ? `Credit note ${r.number_display} issued` : 'Credit note issued'),
		inlineErrors: true
	});

export const logReminderMutation = () =>
	createResourceMutation({
		fn: (v: { id: string; req: LogReminderBody }) => api.logReminder(v.id, v.req),
		invalidate: (v) => [paymentsKeys.receivable(v.id), paymentsKeys.receivableLists()],
		successToast: 'Reminder logged',
		inlineErrors: true
	});

/** Logging a cheque shows on the cheque lists and on the receivable it pays (its `in_cheques_paise`). */
export const recordChequeMutation = () =>
	createResourceMutation({
		fn: (v: { req: RecordChequeBody; commandId: string }) => api.recordCheque(v.req, v.commandId),
		invalidate: () => [
			paymentsKeys.chequeLists(),
			paymentsKeys.receivableLists(),
			[...root, 'receivable'],
			[...root, 'token-orders']
		],
		successToast: 'Cheque logged',
		inlineErrors: true
	});

/** A post-dated set is logged whole: the register, the invoices they cover and the cheques the customer holds refresh. */
export const recordChequeSeriesMutation = () =>
	createResourceMutation({
		fn: (v: { req: RecordChequeSeriesBody }) => api.recordChequeSeries(v.req),
		invalidate: () => [
			paymentsKeys.chequeLists(),
			paymentsKeys.receivableLists(),
			[...root, 'receivable'],
			[...root, 'token-orders']
		],
		successToast: 'Cheques logged',
		inlineErrors: true
	});

/** One step of a cheque's life: the cheque is written into its entry (re-read on a 204) and the lists refresh. */
function chequeWrite<V extends { id: string }>(
	fn: (vars: V) => Promise<ChequeDto | null>,
	successToast: string,
	{ money = false, inlineErrors = true, tokens = false } = {}
) {
	return createResourceMutation({
		fn,
		writes: (v: V, cheque) => [[paymentsKeys.cheque(v.id), cheque]],
		invalidate: () => [
			paymentsKeys.chequeLists(),
			// a clearance or a bounce changes what the customer owes and what the orders have received
			...(money ? [...MONEY_KEYS] : []),
			// what a cheque pays moved: the orders waiting for their token, and the customer's other cheques
			...(tokens ? [[...root, 'token-orders']] : [])
		],
		successToast,
		inlineErrors
	});
}

export const depositChequeMutation = () =>
	chequeWrite(
		(v: { id: string; commandId: string }) => api.depositCheque(v.id, v.commandId),
		'Cheque deposited',
		{ inlineErrors: false }
	);
export const clearChequeMutation = () =>
	chequeWrite(
		(v: { id: string; commandId: string }) => api.clearCheque(v.id, v.commandId),
		'Cheque cleared. An order waiting for its advance moves on in a moment.',
		{
			money: true,
			inlineErrors: false
		}
	);
export const representChequeMutation = () =>
	chequeWrite(
		(v: { id: string; commandId: string }) => api.representCheque(v.id, v.commandId),
		'Cheque back in hand',
		{ money: true, inlineErrors: false }
	);
export const settleChequeMutation = () =>
	chequeWrite(
		(v: { id: string; commandId: string }) => api.settleCheque(v.id, v.commandId),
		'Marked as settled',
		{ inlineErrors: false }
	);
export const undoChequeStepMutation = () =>
	chequeWrite(
		(v: { id: string; step: ChequeUndoStep; req: { reason: string }; commandId: string }) =>
			api.undoChequeStep(v.id, v.step, v.req, v.commandId),
		'Step undone',
		{ money: true }
	);
export const bounceChequeMutation = () =>
	chequeWrite(
		(v: { id: string; req: BounceChequeBody; commandId: string }) =>
			api.bounceCheque(v.id, v.req, v.commandId),
		'Bounce recorded',
		{
			money: true
		}
	);
export const returnChequeMutation = () =>
	chequeWrite(
		(v: { id: string; req: ReturnChequeBody; commandId: string }) =>
			api.returnCheque(v.id, v.req, v.commandId),
		'Cheque handed back',
		{
			money: true
		}
	);
/** Changing what a cheque pays: after clearance the new lines are paid at once, so the money keys refresh too. */
export const setChequeAllocationsMutation = () =>
	chequeWrite(
		(v: { id: string; req: SetChequeAllocationsBody }) => api.setChequeAllocations(v.id, v.req),
		'Allocation saved',
		{ money: true, tokens: true }
	);
export const complaintChequeMutation = () =>
	chequeWrite(
		(v: { id: string; req: { filed_on?: string } }) => api.fileChequeComplaint(v.id, v.req),
		'Complaint recorded'
	);
export const noticeChequeMutation = () =>
	chequeWrite(
		(v: { id: string; req: { sent_on: string; served_on?: string } }) =>
			api.sendChequeNotice(v.id, v.req),
		'Notice recorded'
	);

export { exportReceivables, exportCheques, exportDepositSlips } from './api';
