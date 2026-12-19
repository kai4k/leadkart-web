/**
 * Marketplace writes. A purchase request answers the PENDING purchase (201, the saga finishes in Go's worker): it is
 * written into the purchase's own key when the caller may read it, and the storefront, the lead, the purchases and the
 * account are re-read, since a pending purchase already holds a slot and counts against the allowance.
 */
import { createResourceMutation } from '#lib/api/mutations.ts';
import { sharedKeys } from '#lib/api/query-keys.ts';
import type { CommandIds } from '#lib/utils/command-ids.ts';
import * as api from './api';
import { lineOutcomes, sendCheckout, sendPurchase } from './checkout';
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

/**
 * One buy. Its command id belongs to what is asked, not to the press (`commandIds`, one set per pane): pressing Buy again
 * after a lost answer sends the same id, and Go replays the 201.
 */
export function requestPurchaseMutation(commandIds: CommandIds) {
	return createResourceMutation({
		fn: (body: RequestPurchaseBody) => sendPurchase(body, commandIds),
		// the key is the purchase's own id, which only the answer holds; the answer is never a 204 here (a purchase
		// request that answers no purchase throws in the gateway), so the "keys must not depend on data" fallback
		// to invalidation is never needed
		writes: (_body, answer) =>
			answer.purchase ? [[marketplaceKeys.purchase(answer.id), answer.purchase]] : [],
		invalidate: (body) => afterPurchase(body.lead_id),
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
export function checkoutMutation(commandIds: CommandIds) {
	const after = () => [marketplaceKeys.all, sharedKeys.memberSearches()];
	return createResourceMutation({
		fn: async (body: CheckoutBody) => lineOutcomes(await sendCheckout(body, commandIds)),
		invalidate: after,
		invalidateOnError: after,
		successToast: '',
		inlineErrors: true
	});
}

/** "Try again" for a stalled purchase, or a confirmed one whose CRM link is not recorded yet. */
export function retryPurchaseMutation() {
	return createResourceMutation({
		fn: (purchase: Pick<Purchase, 'id' | 'lead_id'>) => api.retryPurchase(purchase.id),
		writes: (purchase, answer) => [[marketplaceKeys.purchase(purchase.id), answer]],
		invalidate: (purchase) => afterPurchase(purchase.lead_id),
		inlineErrors: true
	});
}
