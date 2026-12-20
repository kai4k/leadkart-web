/**
 * The words for a customer's credit position, in ONE place: the reasons the confirm gate gives (`over_limit`,
 * `overdue`, `on_hold`) and the account's state. Read by the customer account tray (Payments) and the credit hold tray
 * (Orders), so the two never say it differently. The types come from Go's contract. Pure.
 */
import type { CustomerAccountDto, OrderDto } from './schemas';

/** Go's `MaxCreditOverrideReason`: the longest `credit_override_reason` a confirm takes. */
export const MAX_CREDIT_OVERRIDE_REASON = 300;

export type CreditState = CustomerAccountDto['state'];
/** A state that is a reason a confirm is held: every state but `ok`. */
export type CreditReason = Exclude<CreditState, 'ok'>;

const CREDIT_REASON_LABEL: Record<CreditReason, string> = {
	over_limit: 'Over the credit limit',
	overdue: 'Has an invoice overdue',
	on_hold: 'On a manual hold'
};

export const CREDIT_STATE_LABEL: Record<CreditState, string> = {
	ok: 'In good standing',
	over_limit: CREDIT_REASON_LABEL.over_limit,
	overdue: CREDIT_REASON_LABEL.overdue,
	on_hold: CREDIT_REASON_LABEL.on_hold
};

/** "Over the credit limit, has an invoice overdue" for the reasons a hold gives (sentence case, one line). */
export function creditReasonLine(reasons: readonly CreditReason[]): string {
	return reasons
		.map((r, i) =>
			i === 0
				? CREDIT_REASON_LABEL[r]
				: CREDIT_REASON_LABEL[r].replace(/^./, (c) => c.toLowerCase())
		)
		.join(', ');
}

/** Who let the order past a credit hold, why and when: "Asha Rao: a long-standing customer (12 Nov, 4:10 pm)". */
export const creditOverrideText = (
	o: NonNullable<OrderDto['credit_override']>,
	when: string
): string => `${o.by_name ? `${o.by_name}: ` : ''}${o.reason} (${when})`;
