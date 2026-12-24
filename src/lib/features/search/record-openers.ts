/** What each kind of record hit is called, which permission finds it, and where it opens. */
import { resolve } from '$app/paths';
import { P, type Permission } from '#lib/features/auth/index.ts';
import { NAV_ICONS } from '#lib/config/nav-icons.ts';
import type { LucideIcon } from '#lib/icons/index.ts';
import type { RecordSearchHit } from './schemas';

export type Can = (permission: Permission) => boolean;

type RecordOpener = {
	heading: string;
	/** The heading when the typed text reads as a phone number: Go matched these by phone. */
	phoneHeading?: string;
	icon: LucideIcon;
	/** Any one of these lets Go search the kind (record_search.go). */
	permissions: readonly Permission[];
	href: (hit: RecordSearchHit, can: Can) => string;
};

const lead = (id: string) =>
	resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view: 'all', id });
const medicine = (id: string) =>
	resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines', id });
const order = (kind: 'orders' | 'quotations', id: string) =>
	resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind, id });
const payment = (view: 'customers' | 'post-dated', id: string) =>
	resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view, id });

export const RECORD_OPENERS: Readonly<Record<string, RecordOpener>> = {
	leads: {
		heading: 'Leads',
		phoneHeading: 'Leads by phone',
		icon: NAV_ICONS.leads,
		permissions: [P.crmLeadsRead],
		href: (hit) => lead(hit.id)
	},
	customers: {
		heading: 'Customers',
		phoneHeading: 'Customers by phone',
		icon: NAV_ICONS.payments,
		permissions: [P.ordersPaymentsRead],
		// a customer is its lead; someone who reads money but not leads gets the customer's account instead
		href: (hit, can) => (can(P.crmLeadsRead) ? lead(hit.id) : payment('customers', hit.id))
	},
	orders: {
		heading: 'Orders',
		icon: NAV_ICONS.orders,
		permissions: [P.ordersOrdersRead],
		href: (hit) => order('orders', hit.id)
	},
	quotations: {
		heading: 'Quotations',
		icon: NAV_ICONS.quotations,
		permissions: [P.ordersQuotationsRead],
		href: (hit) => order('quotations', hit.id)
	},
	invoices: {
		heading: 'Invoices',
		icon: NAV_ICONS.invoices,
		permissions: [P.ordersInvoicesRead],
		href: (hit) => resolve('/(app)/invoices/[[id=uuid]]', { id: hit.id })
	},
	cheques: {
		heading: 'Cheques',
		icon: NAV_ICONS.payments,
		permissions: [P.ordersPaymentsRead],
		href: (hit) => payment('post-dated', hit.id)
	},
	products: {
		heading: 'Products',
		icon: NAV_ICONS.inventory,
		permissions: [P.inventoryCatalogRead, P.inventoryCatalogManage],
		href: (hit) => medicine(hit.id)
	},
	batches: {
		heading: 'Batches',
		icon: NAV_ICONS.inventory,
		permissions: [P.inventoryStockRead, P.inventoryStockManage],
		// a batch has no page of its own: its medicine lists it
		href: (hit) => medicine(hit.parent_id ?? hit.id)
	},
	suppliers: {
		heading: 'Suppliers',
		icon: NAV_ICONS.purchaseSuppliers,
		permissions: [P.purchaseSuppliersRead],
		href: (hit) => resolve('/(app)/purchase/suppliers/[[id=uuid]]', { id: hit.id })
	}
};

export const RECORD_PERMISSIONS = Object.values(RECORD_OPENERS).flatMap((o) => o.permissions);
