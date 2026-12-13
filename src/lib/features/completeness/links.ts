/**
 * Where a line of "Complete your data" leads: the list its number counts (Go: the `?missing=` filter of the kind's
 * list opens exactly those rows) or an app's Import inbox. The company profile's lines use `companyHref`, shared with the
 * refusal note (`#lib/components/feedback/missing-field-links.ts`).
 */
import type { ResolvedPathname } from '$app/types';
import { resolve } from '$app/paths';
import { inboxOfKind } from '#lib/features/imports/index.ts';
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
	customer: (field) => withQuery(resolve('/(app)/leads'), { missing: field }),
	// an opening bill still owed: the receivables (Payments) and the payables (Purchase) lists
	opening_receivable: (field) =>
		withQuery(resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'due' }), {
			missing: field
		}),
	opening_payable: (field) =>
		withQuery(resolve('/(app)/purchase/payables/[[id=uuid]]', {}), { missing: field })
};

export const listHref = (kind: RecordKind, field: string): ResolvedPathname => LIST[kind](field);

/** Each import kind's Import inbox, in the app that owns the rows: the importer's own table (`INBOX_KINDS`). */
export const inboxHref = (kind: ToFixKind): ResolvedPathname => inboxOfKind(kind);
