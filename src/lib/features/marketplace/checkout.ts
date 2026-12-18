/**
 * Checkout: the cart's leads bought one after another (`POST /marketplace/purchases` each: Go has one purchase per
 * lead until its checkout route lands, so one outcome per line; `checkoutMutation` is the one seam to swap then).
 * A refusal about the whole account (the allowance, the day's cap, the end date, an impersonation) ends the run:
 * every line after it would be refused for the same reason, and is "not tried". A run can also be stopped (the sheet
 * closed): the lines not yet sent are "stopped" and stay in the cart. A line is settled the moment Go has answered it
 * for good, so the cart (kept in the tab) is true after every line, whatever happens to the run. No component
 * fetches: the caller hands in `buy`.
 */
import { ApiError, describeError } from '#lib/api/errors.ts';
import type { CommandIds } from '#lib/utils/command-ids.ts';
import type { PurchaseRequested } from './api';
import * as api from './api';

export type LineOutcome =
	| { leadId: string; kind: 'requested'; purchaseId: string | undefined }
	| { leadId: string; kind: 'refused'; code: string | undefined; text: string }
	| { leadId: string; kind: 'skipped' }
	| { leadId: string; kind: 'stopped' };

/** Refusals about the account, not the lead: the rest of the cart would be refused the same way. */
const ACCOUNT_CODES: ReadonlySet<string> = new Set([
	'allowance_exhausted',
	'daily_cap_reached',
	'entitlement_ended',
	'paid_mode_unavailable',
	'impersonation_not_allowed',
	'tenant_scope_not_supported'
]);

/** Refusals that finish a line: nothing the buyer does changes them. */
const FINAL_CODES: ReadonlySet<string> = new Set([
	'lead_sold_out',
	'already_owned',
	'lead_not_found'
]);

/**
 * One purchase under the lead's command id: the same id on every try of the same lead until a 2xx, so a lost answer is
 * replayed by Go instead of buying twice, and another lead never shares it.
 */
export function sendPurchase(
	leadId: string,
	commandIds: CommandIds,
	send: (leadId: string, commandId: string) => Promise<PurchaseRequested> = (id, commandId) =>
		api.requestPurchase({ lead_id: id }, commandId)
): Promise<PurchaseRequested> {
	return commandIds.run(leadId, (commandId) => send(leadId, commandId));
}

export async function runCheckout(
	leadIds: readonly string[],
	buy: (leadId: string) => Promise<{ id: string }>,
	onLine?: (outcome: LineOutcome) => void,
	signal?: AbortSignal
): Promise<LineOutcome[]> {
	const out: LineOutcome[] = [];
	const push = (o: LineOutcome) => {
		out.push(o);
		onLine?.(o);
	};
	let refusedForAccount = false;
	for (const leadId of leadIds) {
		if (signal?.aborted) {
			push({ leadId, kind: 'stopped' });
			continue;
		}
		if (refusedForAccount) {
			push({ leadId, kind: 'skipped' });
			continue;
		}
		try {
			const answer = await buy(leadId);
			push({ leadId, kind: 'requested', purchaseId: answer.id });
		} catch (e) {
			const code = e instanceof ApiError ? e.code : undefined;
			// a lost 201 sent again: the purchase exists and is going through, which is a success, not a refusal
			if (code === 'purchase_pending') push({ leadId, kind: 'requested', purchaseId: undefined });
			else {
				push({ leadId, kind: 'refused', code, text: describeError(e) });
				if (code !== undefined && ACCOUNT_CODES.has(code)) refusedForAccount = true;
			}
		}
	}
	return out;
}

/** Go has answered this line for good: it leaves the cart. Everything else (refused for the day, not tried, stopped) stays. */
export const settledLine = (o: LineOutcome): boolean =>
	o.kind === 'requested' ||
	(o.kind === 'refused' && o.code !== undefined && FINAL_CODES.has(o.code));
