/**
 * What a person typed against open bills (rupees, a line per bill) to Go's lines of a settlement (paise, only the bills
 * that take something). Pure; both sides' forms use it (a supplier payment, a customer's receipt).
 */
import { rupeesToPaise } from './money.ts';

/** One line of the open-bills editor: a bill and the rupees put against it. */
export type SettlementLine<K extends string = string> = {
	kind: K;
	id: string;
	amount_rupees: number;
};

/** Go's line of a settlement. */
export type ApplicationLine<K extends string = string> = {
	target_kind: K;
	target_id: string;
	amount_paise: number;
};

/** The lines that take something (above 0), in the order of the form: what Go is sent. */
export const toApplications = <K extends string>(
	lines: readonly SettlementLine<K>[]
): ApplicationLine<K>[] =>
	lines
		.filter((l) => l.amount_rupees > 0)
		.map((l) => ({
			target_kind: l.kind,
			target_id: l.id,
			amount_paise: rupeesToPaise(l.amount_rupees)
		}));
