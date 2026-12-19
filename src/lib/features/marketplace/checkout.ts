/**
 * Buying: the cart in one command (`POST /marketplace/checkouts`, one result per line) and the one-lead purchase. A
 * line Go answered for good leaves the cart; a line refused for today (the allowance, the day's cap) stays. No
 * component fetches.
 */
import { ApiError, describeError } from '#lib/api/errors.ts';
import type { CommandIds } from '#lib/utils/command-ids.ts';
import type { PurchaseRequested } from './api';
import * as api from './api';
import type { CheckoutBody, CheckoutLine, RequestPurchaseBody } from './schemas';

export type LineOutcome =
	| { leadId: string; kind: 'requested'; purchaseId: string | undefined; earlier?: true }
	| { leadId: string; kind: 'refused'; code: string; text: string };

/** Refusals that finish a line: nothing the buyer does changes them. */
const FINAL_CODES: ReadonlySet<string> = new Set([
	'lead_sold_out',
	'already_owned',
	'lead_not_found'
]);

/** What an earlier request holds keeps the member named then: a member picked since was not applied. */
export const EARLIER_REQUEST_TEXT = 'Already requested earlier, so who works it was set then.';

/** `purchase_pending`: the purchase exists and is going through, which is a success, not a refusal. */
export const lineOutcomes = (lines: readonly CheckoutLine[]): LineOutcome[] =>
	lines.map((l) =>
		l.result === 'requested' || l.result === 'purchase_pending'
			? {
					leadId: l.lead_id,
					kind: 'requested',
					purchaseId: l.purchase_id,
					...(l.result === 'purchase_pending' ? { earlier: true as const } : {})
				}
			: {
					leadId: l.lead_id,
					kind: 'refused',
					code: l.result,
					text: describeError(new ApiError(409, undefined, l.result))
				}
	);

/**
 * A request's command id belongs to what it asks: the same id on every try of the same body until a 2xx, so a lost
 * answer is replayed by Go instead of buying twice, and another lead, cart or owner never shares it.
 */
export function sendPurchase(
	body: RequestPurchaseBody,
	commandIds: CommandIds,
	send: (
		body: RequestPurchaseBody,
		commandId: string
	) => Promise<PurchaseRequested> = api.requestPurchase
): Promise<PurchaseRequested> {
	return commandIds.run(JSON.stringify(body), (commandId) => send(body, commandId));
}

export function sendCheckout(
	body: CheckoutBody,
	commandIds: CommandIds,
	send: (body: CheckoutBody, commandId: string) => Promise<CheckoutLine[]> = api.checkout
): Promise<CheckoutLine[]> {
	return commandIds.run(JSON.stringify(body), (commandId) => send(body, commandId));
}

/** Go has answered this line for good: it leaves the cart. Everything else (refused for the day) stays. */
export const settledLine = (o: LineOutcome): boolean =>
	o.kind === 'requested' || FINAL_CODES.has(o.code);
