import { rupeesToPaise } from './money.ts';
/**
 * The oldest-first rule, the one place the web says it: a credit is set against open bills by due date, then bill date,
 * then id, each bill taking what it owes (or what is left), the rest staying on account. It is Go's rule
 * (`internal/common/settlement`) and Go's own case table (`api/generated/oldest-first-cases.json`, pinned with the contract)
 * is what the tests run, so the suggestion the web fills in is the one Go would make. Pure.
 */

/** The kinds of bill a credit is set against: a customer's invoice, a supplier's bill, an opening bill either side's. */
type BillKind = 'invoice' | 'bill' | 'opening';

/** What an open bill is to a settlement, whichever side it is on. */
export interface OpenBill<K extends BillKind = BillKind> {
	id: string;
	kind: K;
	/** the number people know it by (maybe empty for an opening bill of the old books) */
	number: string;
	/** the supplier's or customer's own reference, when it has one */
	reference?: string;
	/** `YYYY-MM-DD` */
	due_on: string;
	/** `YYYY-MM-DD` */
	bill_date: string;
	outstanding_paise: number;
}

/** Go takes at most this many lines in one write. */
export const MAX_APPLICATIONS = 100;

export interface Takes {
	takes: { id: string; amount_paise: number }[];
	left_paise: number;
}

/**
 * Fills the bills in the order given: each takes what it owes or what is left, a bill that owes nothing is skipped, a
 * credit below nothing takes nothing. What cannot be placed is `left_paise`.
 */
export function fillInOrder<T extends { id: string; outstanding_paise: number }>(
	paise: number,
	bills: readonly T[]
): Takes {
	let left = Math.max(0, paise);
	const takes: Takes['takes'] = [];
	for (const bill of bills) {
		if (left <= 0) break;
		const take = Math.min(left, bill.outstanding_paise);
		if (take <= 0) continue;
		takes.push({ id: bill.id, amount_paise: take });
		left -= take;
	}
	return { takes, left_paise: left };
}

/**
 * Oldest first. Go compares the text bytes, so each key is compared with `<`, never `localeCompare` (which would put
 * `a` before `B`). The caller's list is not reordered.
 */
export function settleOldestFirst(paise: number, bills: readonly OpenBill[]): Takes {
	const older = (a: OpenBill, b: OpenBill): number => {
		for (const key of ['due_on', 'bill_date', 'id'] as const) {
			if (a[key] < b[key]) return -1;
			if (a[key] > b[key]) return 1;
		}
		return 0;
	};
	return fillInOrder(paise, [...bills].sort(older));
}

/** Zod refinement for a payment split: it cannot put more than the amount, nor over too many bills. */
export function checkApplications(
	v: { amount_rupees: number; applications: readonly { amount_rupees: number }[] },
	ctx: { addIssue(issue: { code: 'custom'; path: string[]; message: string }): void }
): void {
	const taking = v.applications.filter((a) => a.amount_rupees > 0);
	const put = taking.reduce((sum, a) => sum + rupeesToPaise(a.amount_rupees), 0);
	const message =
		put > rupeesToPaise(v.amount_rupees)
			? 'purchase.errors.beyondAmount'
			: taking.length > MAX_APPLICATIONS
				? 'purchase.errors.tooManyBills'
				: null;
	if (message) ctx.addIssue({ code: 'custom', path: ['applications'], message });
}
