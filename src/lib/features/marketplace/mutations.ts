/**
 * Marketplace writes. A purchase request answers the PENDING purchase (201, the saga finishes in Go's worker): it is
 * written into the purchase's own key when the caller may read it, and the storefront, the lead, the purchases and the
 * account are re-read, since a pending purchase already holds a slot and counts against the allowance.
 */
import { createResourceMutation } from '#lib/api/mutations.ts';
import type { CommandIds } from '#lib/utils/command-ids.ts';
import * as api from './api';
import { runCheckout, sendPurchase, type LineOutcome } from './checkout';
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

/**
 * One buy. Its command id belongs to the lead, not to the press (`commandIds`, one set per pane): pressing Buy again
 * after a lost answer sends the same id, and Go replays the 201.
 */
export function requestPurchaseMutation(commandIds: CommandIds) {
	return createResourceMutation({
		fn: (body: RequestPurchaseBody) => sendPurchase(body.lead_id, commandIds),
		// the key is the purchase's own id, which only the answer holds; the answer is never a 204 here (a purchase
		// request that answers no purchase throws in the gateway), so the "keys must not depend on data" fallback
		// to invalidation is never needed
		writes: (_body, answer) =>
			answer.purchase ? [[marketplaceKeys.purchase(answer.id), answer.purchase]] : [],
		invalidate: (body) => afterPurchase(body.lead_id),
		// the pane says "Confirming..." itself: no toast for a request that has not finished
		inlineErrors: true
	});
}

/**
 * The cart's checkout: the lines bought one after another, each line streamed to `onLine` the moment Go has answered
 * it (the cart is true after every line), stopped at the next line by `signal`, and every read re-read ONCE at the end
 * (a re-read per line would make a 50-line cart three reads a line, in series). The one place that changes when Go's
 * checkout route lands (Go Task 16): `runCheckout` becomes one `api.checkout` call mapped to the same outcomes.
 */
export function checkoutMutation(commandIds: CommandIds) {
	return createResourceMutation({
		fn: (run: {
			ids: readonly string[];
			signal: AbortSignal;
			onLine: (outcome: LineOutcome) => void;
		}) =>
			runCheckout(run.ids, (leadId) => sendPurchase(leadId, commandIds), run.onLine, run.signal),
		invalidate: () => [marketplaceKeys.all],
		invalidateOnError: () => [marketplaceKeys.all],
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
