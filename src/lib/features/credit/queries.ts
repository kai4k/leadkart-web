/**
 * The credit feature's reads and writes. A receipt changes what customers owe (Payments), the order it is the token of
 * (Orders) and the Home totals, so all three are re-read. The open bills a settlement is made against are read once
 * while a form is open and never from a stale copy.
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';
import type { RecordReceiptBody } from './schemas';
import { creditKey, type CreditSide } from './sides';

/** A receipt and the id of its submit: a resend of the same submit carries the same one (`utils/command-id.ts`). */
export interface ReceiptSubmit {
	req: RecordReceiptBody;
	commandId: string;
}

export const recordReceiptMutation = () =>
	createResourceMutation({
		fn: ({ req, commandId }: ReceiptSubmit) => api.recordReceipt(req, commandId),
		invalidate: () => [queryRoots.orders, queryRoots.payments, queryRoots.home],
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
