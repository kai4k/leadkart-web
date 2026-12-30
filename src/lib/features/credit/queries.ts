/**
 * The credit feature's reads and writes. A receipt changes what customers owe (Payments), the order it is the token of
 * (Orders) and the Home totals, so all three are re-read. The open bills a settlement is made against are read once
 * while a form is open and never from a stale copy. A credit written or undone re-reads the side's whole root: the
 * answer is the source in one of three shapes, which the side's own detail caches read again.
 */
import { createQuery } from '@tanstack/svelte-query';
import { ApiError, ConflictError, ValidationError } from '#lib/api/api-errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createSettlingQuery } from '#lib/api/settling.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import { formatMoney, plural } from '#lib/utils/format.ts';
import * as api from './api';
import type {
	ApplicationFilter,
	ApplyCreditBody,
	CancelReceiptBody,
	CreditApplication,
	ImportCreditPreview,
	PartyCredits,
	Receipt,
	ReceiptRow,
	ReceiptsMeta,
	ReceiptsParams,
	RecordReceiptBody,
	RefundAdvanceBody,
	RefundOrderBody
} from './schemas';
import { CREDIT_SIDES, creditKey, type CreditSide } from './credit-sides';

/** A receipt and the id of its submit: a resend of the same submit carries the same one (`api/command-submit.ts`). */
export interface ReceiptSubmit {
	req: RecordReceiptBody;
	commandId: string;
}

export const recordReceiptMutation = () =>
	createResourceMutation({
		fn: ({ req, commandId }: ReceiptSubmit) => api.recordReceipt(req, commandId),
		invalidate: () => [queryRoots.orders, queryRoots.payments, queryRoots.home],
		// the order stopped waiting for its token (paid, cancelled) while the sheet was open: the screen reads it again
		invalidateOnError: (_v, error) =>
			error instanceof ApiError && error.code === 'order_not_awaiting_token'
				? [queryRoots.orders]
				: [],
		successToast: (_v, made) => `Receipt ${made.number} recorded`,
		inlineErrors: true
	});

/**
 * The bills of a party a credit can be set against, read once while the form is open: not refetched on focus or
 * reconnect, dropped when the form closes, so what a person typed is never reconciled against a copy that aged. A write
 * of the side (it lives under the side's root) reads it again.
 */
export const openBillsQuery = (side: CreditSide, getPartyId: () => string) =>
	createQuery(() => {
		const partyId = getPartyId();
		return {
			queryKey: creditKey(side, 'open-bills', partyId),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.listOpenBills(side, partyId, signal),
			enabled: Boolean(partyId),
			staleTime: Infinity,
			gcTime: 0,
			refetchOnWindowFocus: false,
			refetchOnReconnect: false
		};
	});

/** What a party has to its credit and has not applied: one row per credit, oldest first. */
export const partyCreditsQuery = (
	side: CreditSide,
	getPartyId: () => string,
	enabled: () => boolean = () => true
) =>
	createQuery<PartyCredits>(() => {
		const partyId = getPartyId();
		return {
			queryKey: creditKey(side, 'credits', partyId),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.getPartyCredits(side, partyId, signal),
			enabled: Boolean(partyId) && enabled()
		};
	});

/** A party's, a source's or a target's applications and their reversals, newest first. */
export const applicationsList = (
	side: CreditSide,
	getFilter: () => ApplicationFilter,
	enabled: () => boolean = () => true
): InfiniteList<CreditApplication> =>
	createInfiniteList<CreditApplication>({
		read: () => {
			const filter = getFilter();
			return {
				queryKey: creditKey(side, 'applications', filter),
				queryFn: ({ cursor, signal }) => api.listApplications(side, filter, { cursor }, signal)
			};
		},
		enabled
	});

/** A credit applied and the id of its submit: a resend of the same submit carries the same one. */
export interface ApplySubmit {
	req: ApplyCreditBody;
	commandId: string;
}

/** A write that Go refused as a conflict (the credit or a bill moved) read the figures again, whatever it said. */
const staleOn409 = (side: CreditSide) => (_v: unknown, error: Error) =>
	error instanceof ConflictError ? CREDIT_SIDES[side].invalidates : [];

export const applyCreditMutation = (side: CreditSide) =>
	createResourceMutation({
		fn: ({ req, commandId }: ApplySubmit) => api.applyCredit(side, req, commandId),
		invalidate: () => CREDIT_SIDES[side].invalidates,
		invalidateOnError: staleOn409(side),
		successToast: ({ req }) => {
			const paise = req.applications.reduce((sum, a) => sum + a.amount_paise, 0);
			return `${formatMoney(paise)} set against ${plural(req.applications.length, 'bill', 'bills')}`;
		},
		inlineErrors: true
	});

/** An application to undo and why (audited), and the id of its submit. */
export interface UndoSubmit {
	id: string;
	reason: string;
	commandId: string;
}

export const reverseApplicationMutation = (side: CreditSide) =>
	createResourceMutation({
		fn: ({ id, reason, commandId }: UndoSubmit) =>
			api.reverseApplication(side, id, reason, commandId),
		invalidate: () => CREDIT_SIDES[side].invalidates,
		invalidateOnError: staleOn409(side),
		successToast: 'Undone',
		inlineErrors: true
	});

/**
 * What an import's credits would do, read once while it is shown: never from a copy that aged, and read again after
 * any write of the side (it lives under the side's root).
 */
export const importCreditPreviewQuery = (
	side: CreditSide,
	getImportId: () => string,
	enabled: () => boolean = () => true
) =>
	createQuery<ImportCreditPreview>(() => {
		const importId = getImportId();
		return {
			queryKey: creditKey(side, 'import-preview', importId),
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				api.previewImportCredits(side, importId, signal),
			enabled: Boolean(importId) && enabled(),
			staleTime: Infinity,
			gcTime: 0,
			refetchOnWindowFocus: false,
			refetchOnReconnect: false,
			// an import with nothing to apply is an answer; one the company has no opening of is not worth asking again
			retry: false
		};
	});

/** One confirm of an import's credits and the id of its submit. */
export interface ImportCreditsSubmit {
	importId: string;
	fingerprint: string;
	commandId: string;
}

export const applyImportCreditsMutation = (side: CreditSide) =>
	createResourceMutation({
		fn: ({ importId, fingerprint, commandId }: ImportCreditsSubmit) =>
			api.applyImportCredits(side, importId, fingerprint, commandId),
		invalidate: () => CREDIT_SIDES[side].invalidates,
		inlineErrors: true
	});

/** What a refund of either kind is sent with, and the id of its submit. */
export interface RefundSubmit<B> {
	req: B;
	commandId: string;
}

/** A refund changes the order's money, the customer's account and what Payments owes. */
const refundInvalidates = () => [queryRoots.orders, queryRoots.payments, queryRoots.home];
/** Go refused it as the money moved (paid back or applied meanwhile): the screen reads the money again. */
const movedOn409 = (_v: unknown, error: Error) =>
	error instanceof ConflictError ? refundInvalidates() : [];

export const refundAdvanceMutation = (receiptId: () => string) =>
	createResourceMutation({
		fn: ({ req, commandId }: RefundSubmit<RefundAdvanceBody>) =>
			api.refundAdvance(receiptId(), req, commandId),
		invalidate: refundInvalidates,
		invalidateOnError: movedOn409,
		successToast: (_v, made) => `Refund ${made.number} recorded`,
		inlineErrors: true
	});

export const refundOrderMutation = (orderId: () => string) =>
	createResourceMutation({
		fn: ({ req, commandId }: RefundSubmit<RefundOrderBody>) =>
			api.refundOrder(orderId(), req, commandId),
		invalidate: refundInvalidates,
		invalidateOnError: movedOn409,
		successToast: 'Refund recorded',
		inlineErrors: true
	});

/** A refund to undo and why (audited). */
export interface UndoRefundSubmit {
	id: string;
	reason: string;
	commandId: string;
}

export const undoRefundMutation = () =>
	createResourceMutation({
		fn: ({ id, reason, commandId }: UndoRefundSubmit) => api.undoRefund(id, reason, commandId),
		invalidate: refundInvalidates,
		invalidateOnError: movedOn409,
		successToast: 'Refund undone',
		inlineErrors: true
	});

// ── Receipts: the list, one record, and what is done to it ──────────

/** Receipts and what is done to them live under the customer side's root, so every money move on either side reads them again. */
const receiptKeys = {
	lists: () => [...queryRoots.payments, 'receipts'] as const,
	list: (p: ReceiptsParams) => [...receiptKeys.lists(), p] as const,
	one: (id: string) => [...queryRoots.payments, 'receipt', id] as const
};

/** The receipts in the sort asked, as the list scrolls; the first page says the sort Go applied. */
export function receiptsList(
	getParams: () => ReceiptsParams,
	enabled: () => boolean = () => true
): InfiniteList<ReceiptRow, ReceiptsMeta> {
	return createInfiniteList<ReceiptRow, ReceiptsMeta>({
		read: () => {
			const params = getParams();
			return {
				queryKey: receiptKeys.list(params),
				queryFn: ({ cursor, signal }) => api.listReceipts({ ...params, cursor }, signal)
			};
		},
		enabled
	});
}

/**
 * What of a receipt can still change by itself: a token waits for its order, a cancelled receipt waits for its order's
 * answer. While it does the receipt is read again, and when it settles the orders and the lists are read again.
 */
const receiptStatus = (r: Receipt) => `${r.earmark}|${r.order_effect?.status ?? ''}`;
const receiptMoving = (r: Receipt | undefined) =>
	r?.earmark === 'pending' || r?.order_effect?.status === 'pending';

export const receiptQuery = (getId: () => string) =>
	createSettlingQuery<Receipt>({
		getId,
		queryKey: receiptKeys.one,
		read: (id, signal) => api.getReceipt(id, signal),
		statusOf: receiptStatus,
		isMoving: receiptMoving,
		onSettle: (qc) => {
			for (const queryKey of [queryRoots.orders, receiptKeys.lists(), queryRoots.home])
				void qc.invalidateQueries({ queryKey });
		}
	});

/** Everything a receipt's change moves: what customers owe, the orders it was the token of, the Home totals. */
const receiptMoved = () => [queryRoots.orders, queryRoots.payments, queryRoots.home];

/** A receipt to cancel, what its order does with it, and the id of its submit. */
export interface CancelReceiptSubmit {
	id: string;
	body: CancelReceiptBody;
	commandId: string;
}

export const cancelReceiptMutation = () =>
	createResourceMutation({
		fn: ({ id, body, commandId }: CancelReceiptSubmit) => api.cancelReceipt(id, body, commandId),
		writes: ({ id }, receipt) => [[receiptKeys.one(id), receipt]],
		invalidate: receiptMoved,
		// Go refused as the receipt or its order moved (a choice no longer offered, cheques in hand): both are read again
		// (or the money of its order that the dialog did not show: 422 on `money` or `order`)
		invalidateOnError: ({ id }, error) =>
			error instanceof ConflictError ||
			(error instanceof ValidationError &&
				(error.fields.money !== undefined || error.fields.order !== undefined))
				? [receiptKeys.one(id), queryRoots.orders]
				: [],
		successToast: 'Receipt cancelled',
		inlineErrors: true
	});

/** A step that waits for an event, asked for again, and the id of its press. */
export interface StepSubmit {
	id: string;
	commandId: string;
}

/**
 * Try again on a receipt's step: Go answers the receipt (the poll then watches it settle). A 409 `not_pending` is the
 * gateway's `null`: the step is done, the receipt is read again, and there is nothing to say.
 */
const receiptStep = (fn: (v: StepSubmit) => Promise<Receipt | null>, toast: string) =>
	createResourceMutation({
		fn,
		writes: ({ id }: StepSubmit, receipt) => [[receiptKeys.one(id), receipt]],
		invalidate: receiptMoved,
		successToast: (_v, receipt) => (receipt ? toast : ''),
		inlineErrors: true
	});

export const retryReceiptMutation = () =>
	receiptStep(({ id, commandId }) => api.retryReceipt(id, commandId), 'Sent again');

export const retryReceiptCancellationMutation = () =>
	receiptStep(({ id, commandId }) => api.retryReceiptCancellation(id, commandId), 'Sent again');

/** A failed order step to dismiss, why, and the id of its submit. */
export interface DismissSubmit extends StepSubmit {
	reason: string;
}

export const dismissOrderEffectMutation = () =>
	createResourceMutation({
		fn: ({ id, reason, commandId }: DismissSubmit) => api.dismissOrderEffect(id, reason, commandId),
		writes: ({ id }, receipt) => [[receiptKeys.one(id), receipt]],
		invalidate: receiptMoved,
		successToast: 'Dismissed',
		inlineErrors: true
	});
