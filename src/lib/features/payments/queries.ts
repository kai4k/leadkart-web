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
	ListChequesParams,
	ListReceivablesParams,
	LogReminderBody,
	ReceivableDto,
	RecordChequeBody,
	ReturnChequeBody
} from './schemas';

const root = queryRoots.payments;

const paymentsKeys = {
	all: root,
	receivableLists: () => [...root, 'receivable-list'] as const,
	receivableList: (p: ListReceivablesParams) => [...paymentsKeys.receivableLists(), p] as const,
	receivable: (id: string) => [...root, 'receivable', id] as const,
	chequeLists: () => [...root, 'cheque-list'] as const,
	chequeList: (p: ListChequesParams) => [...paymentsKeys.chequeLists(), p] as const,
	cheque: (id: string) => [...root, 'cheque', id] as const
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

// ── Writes ──────────────────────────────────────────────────────────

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
			[...root, 'receivable']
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
