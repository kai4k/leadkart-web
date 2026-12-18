/**
 * Marketplace writes. A purchase request answers the PENDING purchase (201, the saga finishes in Go's worker): it is
 * written into the purchase's own key when the caller may read it, and the storefront, the lead, the purchases and the
 * account are re-read, since a pending purchase already holds a slot and counts against the allowance.
 */
import { createResourceMutation } from '#lib/api/mutations.ts';
import * as api from './api';
import { marketplaceKeys } from './queries';
import type { Purchase, RequestPurchaseBody } from './schemas';

/** The reads a purchase changes: every storefront page, the lead's own, the purchases, the account and its statement. */
const afterPurchase = (leadId: string) =>
	[
		marketplaceKeys.leadsRoot(),
		marketplaceKeys.lead(leadId),
		marketplaceKeys.purchasesRoot(),
		marketplaceKeys.wallet(),
		[...marketplaceKeys.all, 'wallet-entries']
	] as const;

export function requestPurchaseMutation() {
	return createResourceMutation({
		fn: (body: RequestPurchaseBody) => api.requestPurchase(body),
		writes: (_body, answer) =>
			answer.purchase ? [[marketplaceKeys.purchase(answer.id), answer.purchase]] : [],
		invalidate: (body) => afterPurchase(body.lead_id),
		// the pane says "Confirming..." itself: no toast for a request that has not finished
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
