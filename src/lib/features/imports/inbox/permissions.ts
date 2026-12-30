/**
 * Which import permission reads a row kind (Go's `authn.ImportPermission`, conformance design 4.3): the permission of
 * the module that lands it. The inbox list asks for the kinds of one app, and Go answers 403 for the whole list when
 * one kind is not the caller's, so an app lists only the kinds the caller may read.
 */
import { P } from '#lib/features/auth/index.ts';
import { INBOX_KINDS, type InboxApp } from './paths';
import { KIND_ORDER, type WorkbookKindKey } from '../workbook/workbook-sheets.ts';
import type { InboxKind } from './schemas';

export const KIND_PERMISSION: Readonly<Record<InboxKind, string>> = {
	suppliers: P.purchaseSuppliersImport,
	opening_payables: P.purchaseSuppliersImport,
	products: P.inventoryCatalogImport,
	batches: P.inventoryCatalogImport,
	customers: P.crmCustomersImport,
	customer_accounts: P.ordersCustomersImport,
	opening_receivables: P.ordersCustomersImport,
	leads: P.crmLeadsImport,
	lead_follow_ups: P.crmLeadsImport
};

/** The kinds the caller may import, in link order (what a workbook may land as). */
export const importableKinds = (can: (permission: string) => boolean): WorkbookKindKey[] =>
	KIND_ORDER.filter((kind) => can(KIND_PERMISSION[kind]));

/** The kinds of `app`'s inbox the caller may read, in link order. */
export const readableKinds = (app: InboxApp, can: (permission: string) => boolean): InboxKind[] =>
	INBOX_KINDS[app].filter((kind) => can(KIND_PERMISSION[kind]));
