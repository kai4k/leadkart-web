/**
 * The credit feature's reads and writes. A receipt changes what customers owe (Payments), the order it is the token of
 * (Orders) and the Home totals, so all three are re-read. The open bills a settlement is made against are read once
 * while a form is open and never from a stale copy. A credit written or undone re-reads the side's whole root: the
 * answer is the source in one of three shapes, which the side's own detail caches read again.
 */
import { createQuery } from '@tanstack/svelte-query';
import { ApiError, ConflictError } from '#lib/api/errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import { formatMoney, plural } from '#lib/utils/format.ts';
import * as api from './api';
import type {
	ApplicationFilter,
	ApplyCreditBody,
	CreditApplication,
	ImportCreditPreview,
	PartyCredits,
	RecordReceiptBody,
	RefundAdvanceBody,
	RefundOrderBody
} from './schemas';
import { CREDIT_SIDES, creditKey, type CreditSide } from './sides';

/** A receipt and the id of its submit: a resend of the same submit carries the same one (`utils/command-id.ts`). */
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

/** An application to undo and why (audited). */
export interface UndoSubmit {
	id: string;
	reason: string;
}

export const reverseApplicationMutation = (side: CreditSide) =>
	createResourceMutation({
		fn: ({ id, reason }: UndoSubmit) => api.reverseApplication(side, id, reason),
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
