/**
 * Where the Import inbox lives: each app's inbox route, with an open row's id in it (an inbox row is a business record,
 * so its id rides the route's `[[id]]`), and the record a resolved row became, where the app opens one by id.
 */
import type { ResolvedPathname } from '$app/types';
import { resolve } from '$app/paths';
import type { InboxKind } from './schemas';

/** The apps with an Import inbox: each holds the kinds its import permission lands (`INBOX_KINDS`). */
export type InboxApp = 'purchase' | 'stock' | 'payments' | 'leads';

/**
 * Each app's inbox: the row kinds the app owns, in link order (a kind's retry goes to its owning module, and its row is
 * read in the app that owns it, whichever sheet the row came from: an Open bills sheet's supplier rows are Purchase's).
 */
export const INBOX_KINDS: Readonly<Record<InboxApp, readonly InboxKind[]>> = {
	purchase: ['suppliers', 'opening_payables'],
	stock: ['products', 'batches'],
	payments: ['customers', 'customer_accounts', 'opening_receivables'],
	leads: ['leads', 'lead_follow_ups']
};

/** The app whose inbox holds a kind (a waiting row of another kind opens in its own app). */
export const KIND_APP: Readonly<Record<InboxKind, InboxApp>> = Object.fromEntries(
	Object.entries(INBOX_KINDS).flatMap(([app, kinds]) => kinds.map((kind) => [kind, app]))
) as Record<InboxKind, InboxApp>;

export const INBOX_PATHS: Readonly<Record<InboxApp, (rowId?: string) => ResolvedPathname>> = {
	purchase: (id) => resolve('/(app)/purchase/import-inbox/[[id=uuid]]', { id }),
	stock: (id) => resolve('/(app)/inventory/import-inbox/[[id=uuid]]', { id }),
	payments: (id) => resolve('/(app)/payments/import-inbox/[[id=uuid]]', { id }),
	leads: (id) => resolve('/(app)/leads/import-inbox/[[id=uuid]]', { id })
};

/** Where a kind's rows are read: the inbox of the app that owns the kind. */
export const inboxOfKind = (kind: InboxKind): ResolvedPathname => INBOX_PATHS[KIND_APP[kind]]();

/** The page of the record a resolved row landed, for the kinds whose app opens a record by its id. */
export const RECORD_PATHS: Readonly<Partial<Record<InboxKind, (recordId: string) => string>>> = {
	suppliers: (id) => resolve('/(app)/purchase/suppliers/[[id=uuid]]', { id }),
	products: (id) =>
		resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines', id })
};
