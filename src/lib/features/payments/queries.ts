/**
 * TanStack Query hooks for the Payments app.
 *
 * Each cheque write answers the cheque (200) or nothing (204, ADR 0074): `createResourceMutation` writes the answer into
 * the cheque's own cache entry (`writes`), re-reads it on a 204, and invalidates the lists that show it. A clearance also
 * writes payments on the orders it paid, so it invalidates the orders and the receivables too.
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	BounceChequeBody,
	ChangeDueDateBody,
	ChequeDto,
	CreateDepositSlipBody,
	DepositSlipDto,
	ListChequesParams,
	ListReceivablesParams,
	LogReminderBody,
	ReceivableDto,
	RecordChequeBody,
	ReturnChequeBody,
	SetCustomerAccountBody,
	SlipDayBody
} from './schemas';

const root = queryRoots.payments;

const paymentsKeys = {
	all: root,
	receivableLists: () => [...root, 'receivable-list'] as const,
	receivableList: (p: ListReceivablesParams) => [...paymentsKeys.receivableLists(), p] as const,
	receivable: (id: string) => [...root, 'receivable', id] as const,
	chequeLists: () => [...root, 'cheque-list'] as const,
	chequeList: (p: ListChequesParams) => [...paymentsKeys.chequeLists(), p] as const,
	cheque: (id: string) => [...root, 'cheque', id] as const,
	account: (leadId: string) => [...root, 'account', leadId] as const,
	tokenOrders: (leadId: string) => [...root, 'token-orders', leadId] as const,
	slipLists: () => [...root, 'slip-list'] as const,
	slip: (id: string) => [...root, 'slip', id] as const
};

// ── Reads ───────────────────────────────────────────────────────────

/** `enabled` holds the request back while the other half of the app is the open one. */
export function receivablesList(
	getParams: () => ListReceivablesParams,
	enabled: () => boolean = () => true
): InfiniteList<ReceivableDto> {
	return createInfiniteList<ReceivableDto>({
		queryKey: () => paymentsKeys.receivableList(getParams()),
		queryFn: ({ cursor, signal }) => api.listReceivables({ ...getParams(), cursor }, signal),
		enabled
	});
}

export function chequesList(
	getParams: () => ListChequesParams,
	enabled: () => boolean = () => true
): InfiniteList<ChequeDto> {
	return createInfiniteList<ChequeDto>({
		queryKey: () => paymentsKeys.chequeList(getParams()),
		queryFn: ({ cursor, signal }) => api.listCheques({ ...getParams(), cursor }, signal),
		enabled
	});
}

export function receivableQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: paymentsKeys.receivable(getId()),
		queryFn: ({ signal }) => api.getReceivable(getId(), signal),
		enabled: Boolean(getId())
	}));
}

export function chequeQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: paymentsKeys.cheque(getId()),
		queryFn: ({ signal }) => api.getCheque(getId(), signal),
		enabled: Boolean(getId())
	}));
}

/** A customer's credit account; `enabled` holds it back from a caller who may not read payments. */
export function customerAccountQuery(getLeadId: () => string, enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: paymentsKeys.account(getLeadId()),
		queryFn: ({ signal }) => api.getCustomerAccount(getLeadId(), signal),
		enabled: enabled() && Boolean(getLeadId())
	}));
}

/** What one customer owes, oldest due date first: the invoices a new cheque can be allocated to. */
export function customerDuesQuery(getLeadId: () => string) {
	return createQuery(() => ({
		queryKey: [...paymentsKeys.receivableLists(), 'of-customer', getLeadId()] as const,
		queryFn: async ({ signal }) =>
			(await api.listReceivables({ customer_lead_id: getLeadId(), page_size: 50 }, signal)).items,
		enabled: Boolean(getLeadId()),
		staleTime: 15_000
	}));
}

/** The customer's orders still waiting for their token: a token cheque can be allocated to one. */
export function tokenOrdersQuery(getLeadId: () => string) {
	return createQuery(() => ({
		queryKey: paymentsKeys.tokenOrders(getLeadId()),
		queryFn: ({ signal }) => api.listTokenOrders(getLeadId(), signal),
		enabled: Boolean(getLeadId()),
		staleTime: 15_000
	}));
}

/** The cheques in hand that are due and can go on a slip (Go's `to_deposit` view; a page of fifty is a day's slip). */
export function chequesToDepositQuery(enabled: () => boolean) {
	return createQuery(() => ({
		queryKey: [...paymentsKeys.chequeLists(), 'for-slip'] as const,
		queryFn: async ({ signal }) =>
			(await api.listCheques({ view: 'to_deposit', page_size: 50 }, signal)).items,
		enabled: enabled()
	}));
}

export function depositSlipsList(
	enabled: () => boolean = () => true
): InfiniteList<DepositSlipDto> {
	return createInfiniteList<DepositSlipDto>({
		queryKey: () => paymentsKeys.slipLists(),
		queryFn: ({ cursor, signal }) => api.listDepositSlips({ cursor }, signal),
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
 * A customer's account change answers the account (or 204: re-read). The confirm gate reads it, so nothing else is
 * cached from it; the Due detail's tray shows the new position at once.
 */
export const setCustomerAccountMutation = () =>
	createResourceMutation({
		fn: (v: { leadId: string; req: SetCustomerAccountBody }) =>
			api.setCustomerAccount(v.leadId, v.req),
		writes: (v, account) => [[paymentsKeys.account(v.leadId), account]],
		invalidate: () => [],
		successToast: 'Credit account saved',
		inlineErrors: true
	});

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
			...(money ? [paymentsKeys.receivableLists(), [...root, 'receivable'], queryRoots.orders] : [])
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
export const depositSlipMutation = () =>
	slipWrite((v: { id: string }) => api.depositSlip(v.id), 'Slip deposited');
export const clearSlipMutation = () =>
	slipWrite(
		(v: { id: string; req?: SlipDayBody }) => api.clearSlip(v.id, v.req),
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
		fn: (v: { req: RecordChequeBody }) => api.recordCheque(v.req),
		invalidate: () => [
			paymentsKeys.chequeLists(),
			paymentsKeys.receivableLists(),
			[...root, 'receivable'],
			[...root, 'token-orders']
		],
		successToast: 'Cheque logged',
		inlineErrors: true
	});

/** One step of a cheque's life: the cheque is written into its entry (re-read on a 204) and the lists refresh. */
function chequeWrite<V extends { id: string }>(
	fn: (vars: V) => Promise<ChequeDto | null>,
	successToast: string,
	{ money = false, inlineErrors = true } = {}
) {
	return createResourceMutation({
		fn,
		writes: (v: V, cheque) => [[paymentsKeys.cheque(v.id), cheque]],
		invalidate: () => [
			paymentsKeys.chequeLists(),
			// a clearance or a bounce changes what the customer owes and what the orders have received
			...(money ? [paymentsKeys.receivableLists(), [...root, 'receivable'], queryRoots.orders] : [])
		],
		successToast,
		inlineErrors
	});
}

export const depositChequeMutation = () =>
	chequeWrite((v: { id: string }) => api.depositCheque(v.id), 'Cheque deposited', {
		inlineErrors: false
	});
export const clearChequeMutation = () =>
	chequeWrite((v: { id: string }) => api.clearCheque(v.id), 'Cheque cleared', {
		money: true,
		inlineErrors: false
	});
export const representChequeMutation = () =>
	chequeWrite((v: { id: string }) => api.representCheque(v.id), 'Cheque back in hand', {
		money: true,
		inlineErrors: false
	});
export const settleChequeMutation = () =>
	chequeWrite((v: { id: string }) => api.settleCheque(v.id), 'Marked as settled', {
		inlineErrors: false
	});
export const bounceChequeMutation = () =>
	chequeWrite(
		(v: { id: string; req: BounceChequeBody }) => api.bounceCheque(v.id, v.req),
		'Bounce recorded',
		{
			money: true
		}
	);
export const returnChequeMutation = () =>
	chequeWrite(
		(v: { id: string; req: ReturnChequeBody }) => api.returnCheque(v.id, v.req),
		'Cheque handed back',
		{
			money: true
		}
	);
export const noticeChequeMutation = () =>
	chequeWrite(
		(v: { id: string; req: { sent_on: string; served_on?: string } }) =>
			api.sendChequeNotice(v.id, v.req),
		'Notice recorded'
	);
