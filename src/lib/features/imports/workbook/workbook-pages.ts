/**
 * Where each workbook sheet's import page lives: in the app that owns the sheet's kinds (suppliers in Purchase; medicines
 * and batches in Stock; customers and open bills in Payments), what its back link returns to, and the app's import pages
 * side by side (an app that imports two kinds switches between them), and where a row Go holds is finished: the app's
 * Import inbox (a row still to fix, `INBOX_PATHS`) and Complete your data (a record that landed incomplete).
 */
import type { ResolvedPathname } from '$app/types';
import { resolve } from '$app/paths';
import { INBOX_PATHS, KIND_APP, type InboxApp } from '../inbox/paths.ts';
import type { V1SheetKey } from './workbook-sheets.ts';

export interface WorkbookPage {
	/** The page's path, and its name beside the app's other import page. */
	href: string;
	label: string;
	/** The app's import pages, side by side: `label` names the group. */
	app: { key: InboxApp; label: string };
	back: { href: string; label: string };
	/** The owning app's Import inbox, where Go holds the rows still to fix (Complete your data links it too). */
	inbox: ResolvedPathname;
}

/** Complete your data (Home): where every incomplete record is listed. */
export const COMPLETE_YOUR_DATA = resolve('/(app)/home/complete-your-data');

const APP_NAMES: Readonly<Record<InboxApp, string>> = {
	purchase: 'Purchase',
	stock: 'Stock',
	payments: 'Payments',
	leads: 'Leads'
};

/**
 * Where Done sends the person next, for the one run or the whole workbook: the Import inbox of each app that holds a
 * row to fix (a kind's rows are read in the app that owns the kind, whichever sheet they came from), then Complete
 * your data when a record landed incomplete.
 */
export function heldLinks(
	held: readonly string[],
	incomplete: boolean
): Array<{ href: string; label: string }> {
	const links = new Map<string, string>();
	for (const kind of held) {
		const app = (KIND_APP as Readonly<Record<string, InboxApp | undefined>>)[kind];
		if (app) links.set(INBOX_PATHS[app](), `Open the ${APP_NAMES[app]} Import inbox`);
	}
	if (incomplete) links.set(COMPLETE_YOUR_DATA, 'Complete your data');
	return [...links].map(([href, label]) => ({ href, label }));
}

const STOCK = { key: 'stock', label: 'Stock imports' } as const;
const PAYMENTS = { key: 'payments', label: 'Payments imports' } as const;

export const WORKBOOK_PAGES: Readonly<Record<V1SheetKey, WorkbookPage>> = {
	suppliers: {
		href: resolve('/(app)/purchase/import/suppliers'),
		label: 'Suppliers',
		app: { key: 'purchase', label: 'Purchase imports' },
		back: { href: resolve('/(app)/purchase/suppliers/[[id=uuid]]', {}), label: 'Suppliers' },
		inbox: INBOX_PATHS.purchase()
	},
	products: {
		href: resolve('/(app)/inventory/import/medicines'),
		label: 'Medicines',
		app: STOCK,
		back: {
			href: resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines' }),
			label: 'Stock'
		},
		inbox: INBOX_PATHS.stock()
	},
	batches: {
		href: resolve('/(app)/inventory/import/batches'),
		label: 'Batches',
		app: STOCK,
		back: {
			href: resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines' }),
			label: 'Stock'
		},
		inbox: INBOX_PATHS.stock()
	},
	customers: {
		href: resolve('/(app)/payments/import/customers'),
		label: 'Customers',
		app: PAYMENTS,
		back: {
			href: resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'customers' }),
			label: 'Customers'
		},
		inbox: INBOX_PATHS.payments()
	},
	open_bills: {
		href: resolve('/(app)/payments/import/open-bills'),
		label: 'Open bills',
		app: PAYMENTS,
		back: {
			href: resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'due' }),
			label: 'Due'
		},
		inbox: INBOX_PATHS.payments()
	}
};

/** The import pages of `key`'s app, in link order (one page: the app imports one sheet). */
export function appImportPages(key: V1SheetKey): WorkbookPage[] {
	const app = WORKBOOK_PAGES[key].app.key;
	return Object.values(WORKBOOK_PAGES).filter((page) => page.app.key === app);
}
