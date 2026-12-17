/**
 * What the credit components draw, from Go's rows: pure, no DOM and no API. An application and its reversal are two
 * rows in Go's log; a person reads one line, the application, struck through once it is undone.
 */
import { attributedTo } from '#lib/utils/attribution.ts';
import type { AdvanceRefund, ApplicationFilter, CreditApplication } from './schemas';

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
