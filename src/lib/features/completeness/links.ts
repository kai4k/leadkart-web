/**
 * Where a line of "Complete your data" leads: the list its number counts (Go: the `?missing=` filter of the kind's
 * list opens exactly those rows) or an app's Import inbox. The company profile's lines use `companyHref`, shared with the
 * refusal note (`#lib/components/feedback/missing-field-links.ts`).
 */
import type { ResolvedPathname } from '$app/types';
import { resolve } from '$app/paths';
import type { RecordKind, ToFixKind } from './schemas.ts';

const withQuery = (path: string, query: Record<string, string>): ResolvedPathname =>
	`${path}?${new URLSearchParams(query)}` as ResolvedPathname;

const medicines = () =>
	resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines' });

const LIST: Readonly<Record<RecordKind, (field: string) => ResolvedPathname>> = {
	product: (field) => withQuery(medicines(), { missing: field }),
	// the products with a batch that misses the field
	batch: (field) => withQuery(medicines(), { missing: `batch.${field}` }),
	// Go counts the active suppliers; the list's own default is every supplier
	supplier: (field) =>
		withQuery(resolve('/(app)/purchase/suppliers/[[id=uuid]]', {}), {
			missing: field,
			active: 'active'
		}),
	// the customers (converted leads): the Leads app's first view
	customer: (field) => withQuery(resolve('/(app)/leads'), { missing: field })
};

export const listHref = (kind: RecordKind, field: string): ResolvedPathname => LIST[kind](field);

/** Each import kind's Import inbox: the app that owns the rows. */
const purchaseInbox = () => resolve('/(app)/purchase/import-inbox/[[id=uuid]]', {});
const stockInbox = () => resolve('/(app)/inventory/import-inbox/[[id=uuid]]', {});
const paymentsInbox = () => resolve('/(app)/payments/import-inbox/[[id=uuid]]', {});

const INBOX: Readonly<Record<ToFixKind, () => ResolvedPathname>> = {
	suppliers: purchaseInbox,
	products: stockInbox,
	batches: stockInbox,
	customer_accounts: paymentsInbox,
	opening_bills: paymentsInbox
};

export const inboxHref = (kind: ToFixKind): ResolvedPathname => INBOX[kind]();
