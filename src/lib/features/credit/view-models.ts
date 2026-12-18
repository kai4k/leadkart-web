/**
 * What the credit components draw, from Go's rows: pure, no DOM and no API. An application and its reversal are two
 * rows in Go's log; a person reads one line, the application, struck through once it is undone.
 */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { codeCopy } from '#lib/api/code-copy.ts';
import { attributedTo } from '#lib/utils/attribution.ts';
import { formatMoney } from '#lib/utils/format.ts';
import type {
	AdvanceRefund,
	ApplicationFilter,
	CreditApplication,
	MoneyChoice,
	OrderChoice,
	OrderEffect,
	ReceiptRow
} from './schemas';

/** The documents a credit is set from or against, as people name them. */
const KIND_LABEL: Readonly<Record<string, string>> = {
	receipt: 'Receipt',
	payment: 'Payment',
	opening: 'Opening balance',
	invoice: 'Invoice',
	bill: 'Bill',
	debit_note: 'Return'
};

/** "Payment PAY-0001", "Opening balance" (an opening credit may have no number). */
export function documentLabel(kind: string, number: string): string {
	const label = KIND_LABEL[kind] ?? kind;
	return number ? `${label} ${number}` : label;
}

/** A credit to apply as a row names it: "Payment PAY-0001"; one of the old books with no number is "Opening credit". */
export function creditLabel(kind: string, number: string): string {
	return !number && kind === 'opening' ? 'Opening credit' : documentLabel(kind, number);
}

/** The document a line names: where it is, for a link. */
export interface DocumentRef {
	kind: string;
	id: string;
	label: string;
}

/** One line of the list: an application, and the reversal that undid it when there is one. */
export interface ApplicationRow {
	id: string;
	source: DocumentRef;
	target: DocumentRef;
	amountPaise: number;
	appliedOn: string;
	by: string;
	undone?: { on: string; reason: string; by: string };
}

/** What a list of this filter shows of each line: the other end (a source's list shows where it went), or both. */
export type Shows = 'source' | 'target' | 'both';

export const showsFor = (filter: ApplicationFilter): Shows =>
	'source_id' in filter ? 'target' : 'target_id' in filter ? 'source' : 'both';

/**
 * The applications of a page of Go's log as lines. A reversal is folded into the application it undoes (a reversal
 * written after an application comes before it in a newest-first list, so it is already read when its application
 * is); one whose application is not read is no line of its own.
 */
export function applicationRows(
	items: readonly CreditApplication[],
	nameOf: (membershipId: string) => string
): ApplicationRow[] {
	const reversals = new Map(
		items.flatMap((i) => (i.reverses_id === undefined ? [] : [[i.reverses_id, i] as const]))
	);
	const by = (a: CreditApplication) =>
		attributedTo(
			{ bySupport: a.created_by_support, membershipId: a.created_by_membership_id },
			nameOf
		);
	return items
		.filter((i) => i.reverses_id === undefined)
		.map((i) => {
			const reversal = i.reversed_by_id === undefined ? undefined : reversals.get(i.id);
			return {
				id: i.id,
				source: {
					kind: i.source_kind,
					id: i.source_id,
					label: documentLabel(i.source_kind, i.source_number)
				},
				target: {
					kind: i.target_kind,
					id: i.target_id,
					label: documentLabel(i.target_kind, i.target_number)
				},
				amountPaise: i.amount_paise,
				appliedOn: i.applied_on,
				by: by(i),
				undone:
					i.reversed_by_id === undefined
						? undefined
						: {
								on: reversal?.applied_on ?? '',
								reason: reversal?.reason ?? '',
								by: reversal ? by(reversal) : ''
							}
			};
		});
}

/** The membership ids a page of applications names, for one read of their names. */
export const authorsOf = (items: readonly CreditApplication[]): string[] =>
	items.flatMap((i) =>
		!i.created_by_support && i.created_by_membership_id ? [i.created_by_membership_id] : []
	);

/** One advance refund as a line: struck through once undone (its reversal is no line of its own). */
export interface RefundRow {
	id: string;
	number: string;
	method: string;
	reference: string;
	amountPaise: number;
	refundedOn: string;
	undone?: { on: string; reason: string };
}

/** The refunds of a receipt, oldest first as Go sends them; a reversal is folded into the refund it undoes. */
export function refundRows(items: readonly AdvanceRefund[]): RefundRow[] {
	const reversals = new Map(
		items.flatMap((i) => (i.reverses_id === undefined ? [] : [[i.reverses_id, i] as const]))
	);
	return items
		.filter((i) => i.reverses_id === undefined)
		.map((i) => {
			const reversal = reversals.get(i.id);
			return {
				id: i.id,
				number: i.number ?? '',
				method: i.method,
				reference: i.reference,
				amountPaise: i.amount_paise,
				refundedOn: i.refunded_on,
				undone: reversal ? { on: reversal.refunded_on, reason: reversal.reason ?? '' } : undefined
			};
		});
}

// ── Receipts as people read them ─────────────────────────────────────

/** What a receipt is, in one word and a tone: the badge of its row and its record. */
export function receiptState(
	r: Pick<ReceiptRow, 'cancelled_at' | 'earmark' | 'on_account_paise'>
): { label: string; variant: BadgeVariant } {
	if (r.cancelled_at) return { label: 'Cancelled', variant: 'danger' };
	if (r.earmark === 'pending') return { label: 'Waiting', variant: 'warning' };
	if (r.earmark === 'held') return { label: 'Token', variant: 'info' };
	if (r.on_account_paise > 0)
		return { label: `On account ${formatMoney(r.on_account_paise)}`, variant: 'info' };
	return { label: 'Applied', variant: 'success' };
}

/** Why a token went back to the customer's account, as Go says it (`earmark_reason`). */
const RELEASED: Readonly<Record<NonNullable<ReceiptRow['earmark_reason']>, string>> = {
	order_cancelled: 'The order was cancelled. The money is on account.',
	token_already_recorded: 'The order already had a token. The money is on account.',
	order_not_awaiting_token: 'The order had moved on. The money is on account.',
	receipt_cancelled: 'The receipt was cancelled.'
};

/** What a receipt that is, or was, the token of an order says about it; nothing for money that was never one. */
export function earmarkText(r: Pick<ReceiptRow, 'earmark' | 'earmark_reason'>): string | null {
	if (r.earmark === 'pending') return 'Waiting for its order';
	if (r.earmark === 'held') return 'Token of its order';
	if (r.earmark === 'applied') return 'Token, set against the invoice';
	if (r.earmark === 'released') return r.earmark_reason ? RELEASED[r.earmark_reason] : null;
	return null;
}

/** What stops Go deciding an order's other money now (`held_money.blocked_by`), in its own words. */
export const moneyBlockedNote = (
	blockedBy: 'cheques_in_hand' | 'receivable_opening' | undefined
) =>
	blockedBy === 'cheques_in_hand'
		? codeCopy('order_has_cheques_in_hand')
		: blockedBy === 'receivable_opening'
			? codeCopy('receivable_opening')
			: undefined;

/** What each choice of an order's money, and of what a cancelled receipt does to its order, is called. */
export const MONEY_CHOICE_LABEL: Readonly<Record<MoneyChoice, string>> = {
	keep_as_advance: 'Keep it as an advance for the customer',
	refund: 'Refund it now'
};
export const ORDER_CHOICE_LABEL: Readonly<Record<OrderChoice, string>> = {
	keep: 'Keep the order without a token',
	back_to_quotation: 'Send the order back to its quotation',
	cancel_order: 'Cancel the order too'
};
/** A line under a choice that does more than its name says. */
export const ORDER_CHOICE_HINT: Readonly<Partial<Record<OrderChoice, string>>> = {
	back_to_quotation: 'Stock held for it is released.'
};

/**
 * What a receipt cancel did to its order, said once the order has answered (or failed to): Go's `order_state` is the
 * state the order is in now, which says which choice it took.
 */
export function orderEffectText(effect: OrderEffect): string {
	if (effect.status === 'failed')
		return `The order did not change: ${effect.reason === 'money_changed' ? 'its money had changed' : 'it had moved on'}.`;
	if (effect.status === 'pending') return 'Changing the order…';
	if (effect.order_state === 'cancelled') return 'The order was cancelled.';
	if (effect.order_state?.startsWith('quotation_')) return 'The order went back to its quotation.';
	return 'The order stays without a token.';
}
