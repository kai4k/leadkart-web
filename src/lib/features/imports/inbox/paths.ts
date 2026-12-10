/**
 * Where the Import inbox lives: each app's inbox route, with an open row's id in it (an inbox row is a business record,
 * so its id rides the route's `[[id]]`), and the record a resolved row became, where the app opens one by id.
 */
import { resolve } from '$app/paths';
import type { InboxKind } from './schemas';
import type { InboxApp } from './view-models';

export const INBOX_PATHS: Readonly<Record<InboxApp, (rowId?: string) => string>> = {
	purchase: (id) => resolve('/(app)/purchase/import-inbox/[[id=uuid]]', { id }),
	stock: (id) => resolve('/(app)/inventory/import-inbox/[[id=uuid]]', { id }),
	payments: (id) => resolve('/(app)/payments/import-inbox/[[id=uuid]]', { id })
};

/** The page of the record a resolved row landed, for the kinds whose app opens a record by its id. */
export const RECORD_PATHS: Readonly<Partial<Record<InboxKind, (recordId: string) => string>>> = {
	suppliers: (id) => resolve('/(app)/purchase/suppliers/[[id=uuid]]', { id }),
	products: (id) =>
		resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines', id })
};
