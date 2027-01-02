/** The section nav of the Orders app (Orders, Quotations, Schemes, Price lists, Invoices): each only for a person who may read it. */
import { resolve } from '$app/paths';
import { P, session } from '#lib/features/auth/index.ts';

export function orderSectionViews() {
	const views = [];
	if (session.canAny(P.ordersOrdersRead))
		views.push({
			href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders' }),
			label: 'Orders'
		});
	if (session.canAny(P.ordersQuotationsRead))
		views.push({
			href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'quotations' }),
			label: 'Quotations'
		});
	if (session.canAny(P.ordersQuotationsRead))
		views.push({
			href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'schemes' }),
			label: 'Schemes'
		});
	if (session.canAny(P.ordersPriceListsRead))
		views.push({
			href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'price-lists' }),
			label: 'Price lists'
		});
	if (session.canAny(P.ordersInvoicesRead))
		views.push({ href: resolve('/(app)/invoices/[[id=uuid]]', {}), label: 'Invoices' });
	return views;
}
