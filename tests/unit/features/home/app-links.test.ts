/**
 * Where a Home row leads: an app's entry for an app the caller may open, and the approver's queue (the request itself
 * under it) for an approval, a request line of Today and the approvals card's "Review" (final review FA-I5).
 */
import { describe, expect, it, vi } from 'vitest';

// the real `resolve` fills the route's parameters; the shared stub returns the template
vi.mock('$app/paths', () => ({
	resolve: (template: string, params: Record<string, string> = {}) =>
		template
			.replace('/(app)', '')
			.replace('[box=requestbox]', params.box ?? '')
			.replace('[kind=approvalkind]', params.kind ?? '')
			.replace('[kind=orderkind]', params.kind ?? '')
			.replace('[view=paymentview]', params.view ?? '')
			.replace('/[[id=uuid]]', params.id ? `/${params.id}` : '')
}));

import { appLinksOf } from '#lib/features/home/app-links.ts';
import { caps, OWNER, SALES_EXECUTIVE } from '../../../support/go-personas.ts';

describe('appLinksOf', () => {
	it('leads the approvals to the approver queue in the own company', () => {
		expect(appLinksOf(caps([], { tier: 'owner' }), false).approvals).toBe(
			'/approvals/queue/permissions'
		);
	});

	it('leads a discount and a write-off to their own queue', () => {
		const links = appLinksOf(caps([], { tier: 'owner' }), false);
		expect(links.discountApprovals).toBe('/approvals/queue/discounts');
		expect(links.writeOffApprovals).toBe('/approvals/queue/write-offs');
	});

	it('has no queue link inside another company (Go answers tenant_scope_not_supported there)', () => {
		expect(appLinksOf(caps([], { tier: 'owner' }), true).approvals).toBeUndefined();
	});

	it('takes the queue from the catalogue: no capabilities, no link (the route is open to every signed-in member)', () => {
		expect(appLinksOf(null, false).approvals).toBeUndefined();
		expect(appLinksOf(caps([], { tier: 'user' }), false).approvals).toBe(
			'/approvals/queue/permissions'
		);
	});

	it('pins where each "View all" of a list card leads, from the catalogue: the app entry, only for an app the caller may open', () => {
		const owner = appLinksOf(OWNER, false);
		expect({
			leads: owner.leads,
			orders: owner.orders,
			stock: owner.stock,
			dispatch: owner.dispatch,
			approvals: owner.approvals
		}).toEqual({
			leads: '/leads',
			orders: '/orders',
			stock: '/inventory',
			dispatch: '/dispatch',
			approvals: '/approvals/queue/permissions'
		});
		// the Payments app has its page: the payment cards lead to it
		expect(owner.payments).toBe('/payments');
		// the invoices to raise are the packed orders: the orders list filtered to them, the same set as Go's count
		expect(owner.invoicesToRaise).toBe('/orders/orders?status=packed');
		// each set of the Payments app has its own path (RCV-M23)
		expect({
			overdue: owner.overdueInvoices,
			toDeposit: owner.chequesToDeposit,
			bounced: owner.chequesBounced
		}).toEqual({
			overdue: '/payments/due?status=overdue',
			toDeposit: '/payments/to-deposit',
			bounced: '/payments/bounced'
		});
		const rep = appLinksOf(SALES_EXECUTIVE, false);
		expect(rep.leads).toBe('/leads');
		expect(rep.stock).toBeUndefined();
		expect(rep.dispatch).toBeUndefined();
	});

	it('has no link to the packed orders for a caller who may not open the orders list', () => {
		expect(appLinksOf(caps(['orders.invoices.read']), false).invoicesToRaise).toBeUndefined();
		expect(appLinksOf(null, false).invoicesToRaise).toBeUndefined();
	});
});
