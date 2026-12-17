/**
 * The two sides credit is set on: a customer's money against their invoices and opening bills (Orders and Payments), a
 * supplier's against their bills (Purchase). One table says what differs: Go's path, the party's name for it, and the
 * cache root the side's own money writes already re-read, so what is read under it (open bills, credits) is read again
 * after any of them.
 */
import { queryRoots } from '#lib/api/query-keys.ts';

export type CreditSide = 'customer' | 'supplier';

export const CREDIT_SIDES = {
	customer: { base: '/v1/orders', party: 'customer', root: queryRoots.payments },
	supplier: { base: '/v1/purchase', party: 'supplier', root: queryRoots.purchase }
} as const satisfies Record<
	CreditSide,
	{ base: '/v1/orders' | '/v1/purchase'; party: 'customer' | 'supplier'; root: readonly string[] }
>;

/** What the credit feature reads under a side's root: `[...root, 'credit', ...]`. */
export const creditKey = (side: CreditSide, ...rest: readonly unknown[]) =>
	[...CREDIT_SIDES[side].root, 'credit', ...rest] as const;
