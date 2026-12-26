/**
 * Marketplace writes. A purchase request answers the PENDING purchase (201, the saga finishes in Go's worker): it is
 * written into the purchase's own key when the caller may read it, and the storefront, the lead, the purchases and the
 * account are re-read, since a pending purchase already holds a slot and counts against the allowance.
 */
import { createResourceMutation } from '#lib/api/mutations.ts';
import { sharedKeys } from '#lib/api/query-keys.ts';
import * as api from './api';
import { lineOutcomes } from './checkout';
import { marketplaceKeys } from './queries';
import type { CheckoutBody, Purchase, RequestPurchaseBody } from './schemas';

/** The reads a purchase changes: every storefront page, the lead's own, the purchases, the account and its statement. */
const afterPurchase = (leadId: string) =>
	[
		marketplaceKeys.leadsRoot(),
		marketplaceKeys.lead(leadId),
		marketplaceKeys.purchasesRoot(),
		marketplaceKeys.wallet(),
		[...marketplaceKeys.all, 'wallet-entries']
	] as const;

/** One buy; `id` is the lead, so each lead holds its own command id until its request is answered. */
export function requestPurchaseMutation() {
	return createResourceMutation({
		fn: (v: { id: string; body: RequestPurchaseBody; commandId: string }) =>
			api.requestPurchase(v.body, v.commandId),
		// the key is the purchase's own id, which only the answer holds; the answer is never a 204 here (a purchase
		// request that answers no purchase throws in the gateway), so the "keys must not depend on data" fallback
		// to invalidation is never needed
		writes: (_vars, answer) =>
			answer.purchase ? [[marketplaceKeys.purchase(answer.id), answer.purchase]] : [],
		invalidate: (v) => afterPurchase(v.id),
		// a refused member (422) is no longer offered: the picker searches again
		invalidateOnError: () => [sharedKeys.memberSearches()],
		// the pane says "Confirming..." itself: no toast for a request that has not finished
		inlineErrors: true
	});
}

/**
 * The cart's checkout: one command, one outcome per line. Every read is re-read whatever the answer (a failed call may
 * have requested some lines), and the member search too (a refused member is no longer offered).
 */
export function checkoutMutation() {
	const after = () => [marketplaceKeys.all, sharedKeys.memberSearches()];
	return createResourceMutation({
		fn: async (v: { body: CheckoutBody; commandId: string }) =>
			lineOutcomes(await api.checkout(v.body, v.commandId)),
		invalidate: after,
		invalidateOnError: after,
		successToast: '',
		inlineErrors: true
	});
}

/** "Try again" for a stalled purchase, or a confirmed one whose CRM link is not recorded yet. */
export function retryPurchaseMutation() {
	return createResourceMutation({
		fn: (v: Pick<Purchase, 'id' | 'lead_id'> & { commandId: string }) =>
			api.retryPurchase(v.id, v.commandId),
		writes: (purchase, answer) => [[marketplaceKeys.purchase(purchase.id), answer]],
		invalidate: (purchase) => afterPurchase(purchase.lead_id),
		inlineErrors: true
	});
}
