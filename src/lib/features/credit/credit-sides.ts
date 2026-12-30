/**
 * The two sides credit is set on: a customer's money against their invoices and opening bills (Orders and Payments), a
 * supplier's against their bills (Purchase). One table says what differs: Go's path, the party's name for it,
 * and the cache roots. `root` is what the side's own money writes already re-read, so what is read under it
 * (open bills, credits, applications) is read again after any of them; `invalidates` is what a credit write re-reads.
 */
import { queryRoots } from '#lib/api/query-keys.ts';

export type CreditSide = 'customer' | 'supplier';

export const CREDIT_SIDES = {
	customer: {
		base: '/v1/orders',
		party: 'customer',
		root: queryRoots.payments,
		invalidates: [queryRoots.payments, queryRoots.orders, queryRoots.home]
	},
	supplier: {
		base: '/v1/purchase',
		party: 'supplier',
		root: queryRoots.purchase,
		invalidates: [queryRoots.purchase, queryRoots.home]
	}
} as const;

/** What the credit feature reads under a side's root: `[...root, 'credit', ...]`. */
export const creditKey = (side: CreditSide, ...rest: readonly unknown[]) =>
	[...CREDIT_SIDES[side].root, 'credit', ...rest] as const;
