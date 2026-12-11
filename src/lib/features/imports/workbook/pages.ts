/**
 * Where each workbook kind's import page lives: in the app that owns the kind (suppliers in Purchase; medicines and
 * batches in Stock; customers and open bills in Payments), what its back link returns to, and the app's import pages
 * side by side (an app that imports two kinds switches between them), and where a row Go holds is finished: the app's
 * Import inbox (a row still to fix) and Complete your data (a record that landed incomplete). Those two are plain
 * paths until their routes exist (Tasks 14 and 15 build them); then `resolve()`.
 */
import { resolve } from '$app/paths';
import type { WorkbookKindKey } from './sheets.ts';

export interface WorkbookPage {
	/** The page's path, and its name beside the app's other import page. */
	href: string;
	label: string;
	/** The app's import pages, side by side: `label` names the group. */
	app: { key: 'purchase' | 'stock' | 'payments'; label: string };
	back: { href: string; label: string };
	/** The owning app's Import inbox, where Go holds the rows still to fix. */
	inbox: string;
}

/** Complete your data (Home): where every incomplete record is listed. */
export const COMPLETE_YOUR_DATA = '/home/complete-your-data';

const PURCHASE_INBOX = '/purchase/import-inbox';
const STOCK_INBOX = '/inventory/import-inbox';
const PAYMENTS_INBOX = '/payments/import-inbox';

const STOCK = { key: 'stock', label: 'Stock imports' } as const;
const PAYMENTS = { key: 'payments', label: 'Payments imports' } as const;

export const WORKBOOK_PAGES: Readonly<Record<WorkbookKindKey, WorkbookPage>> = {
	suppliers: {
		href: resolve('/(app)/purchase/import/suppliers'),
		label: 'Suppliers',
		app: { key: 'purchase', label: 'Purchase imports' },
		back: { href: resolve('/(app)/purchase/suppliers/[[id=uuid]]', {}), label: 'Suppliers' },
		inbox: PURCHASE_INBOX
	},
	products: {
		href: resolve('/(app)/inventory/import/medicines'),
		label: 'Medicines',
		app: STOCK,
		back: {
			href: resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines' }),
			label: 'Stock'
		},
		inbox: STOCK_INBOX
	},
	batches: {
		href: resolve('/(app)/inventory/import/batches'),
		label: 'Batches',
		app: STOCK,
		back: {
			href: resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines' }),
			label: 'Stock'
		},
		inbox: STOCK_INBOX
	},
	customer_accounts: {
		href: resolve('/(app)/payments/import/customers'),
		label: 'Customers',
		app: PAYMENTS,
		back: {
			href: resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'customers' }),
			label: 'Customers'
		},
		inbox: PAYMENTS_INBOX
	},
	opening_bills: {
		href: resolve('/(app)/payments/import/open-bills'),
		label: 'Open bills',
		app: PAYMENTS,
		back: {
			href: resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'due' }),
			label: 'Due'
		},
		inbox: PAYMENTS_INBOX
	}
};

/** The import pages of `key`'s app, in link order (one page: the app imports one kind). */
export function appImportPages(key: WorkbookKindKey): WorkbookPage[] {
	const app = WORKBOOK_PAGES[key].app.key;
	return Object.values(WORKBOOK_PAGES).filter((page) => page.app.key === app);
}
