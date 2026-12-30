/**
 * Where a document of a credit line opens: the record in its own app. Only the side's own documents have a place; the
 * rest has none, and the line shows its label without a link.
 */
import { resolve } from '$app/paths';
import type { CreditSide } from './credit-sides';

const LINKS: Readonly<Record<CreditSide, Readonly<Record<string, (id: string) => string>>>> = {
	supplier: {
		payment: (id) => resolve('/(app)/purchase/payments/[[id=uuid]]', { id }),
		bill: (id) => resolve('/(app)/purchase/bills/[[id=uuid]]', { id }),
		debit_note: (id) => resolve('/(app)/purchase/returns/[[id=uuid]]', { id }),
		opening: (id) => resolve('/(app)/purchase/payables/opening/[id=uuid]', { id })
	},
	customer: {}
};

export const documentHref = (side: CreditSide, kind: string, id: string): string | undefined =>
	LINKS[side][kind]?.(id);
