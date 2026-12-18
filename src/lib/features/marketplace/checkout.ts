/**
 * Checkout: the cart's leads bought one after another (`POST /marketplace/purchases` each: Go has one purchase per
 * lead, so one outcome per line). A refusal about the whole account (the allowance, the day's cap, the end date, paid
 * mode, an impersonation) ends the run: every line after it would be refused for the same reason, and is "not tried".
 * A line that is sold out or already owned is done and leaves the cart; a line the buyer can fix (the account's
 * refusals, a failed request) stays in it. No component fetches: the caller hands in `buy`.
 */
import { ApiError, describeError } from '#lib/api/errors.ts';

export type LineOutcome =
	| { leadId: string; kind: 'requested'; purchaseId: string }
	| { leadId: string; kind: 'refused'; code: string | undefined; text: string }
	| { leadId: string; kind: 'skipped' };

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
	'purchase_pending'
]);

export async function runCheckout(
	leadIds: readonly string[],
	buy: (leadId: string) => Promise<{ id: string }>,
	onLine?: (outcome: LineOutcome) => void
): Promise<LineOutcome[]> {
	const out: LineOutcome[] = [];
	const push = (o: LineOutcome) => {
		out.push(o);
		onLine?.(o);
	};
	let stopped = false;
	for (const leadId of leadIds) {
		if (stopped) {
			push({ leadId, kind: 'skipped' });
			continue;
		}
		try {
			const answer = await buy(leadId);
			push({ leadId, kind: 'requested', purchaseId: answer.id });
		} catch (e) {
			const code = e instanceof ApiError ? e.code : undefined;
			push({ leadId, kind: 'refused', code, text: describeError(e) });
			if (code !== undefined && ACCOUNT_CODES.has(code)) stopped = true;
		}
	}
	return out;
}

/** What stays in the cart after a run: the lines the buyer can still act on (not requested, not finished by Go). */
export function leftInCart(outcomes: readonly LineOutcome[]): string[] {
	return outcomes
		.filter(
			(o) =>
				o.kind === 'skipped' ||
				(o.kind === 'refused' && !(o.code !== undefined && FINAL_CODES.has(o.code)))
		)
		.map((o) => o.leadId);
}
