/**
 * What an import of each kind changes in the cache, for a run and for an inbox retry alike. Total on purpose: a new
 * kind does not compile until it says what it writes.
 */
import type { QueryKey } from '@tanstack/svelte-query';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import type { ImportKindKey } from './types.ts';

// a customer is a CRM record with its credit account (Payments); the Customers sheet lands both
const customer = () => [
	queryRoots.crmLeads,
	queryRoots.orders,
	queryRoots.payments,
	queryRoots.home
];
// a customer's open bill is a receivable (Payments), a supplier's a payable (Purchase): the Open bills sheet lands both
const openBills = () => [queryRoots.payments, queryRoots.purchase, queryRoots.home];
const leadsBook = () => [queryRoots.crmLeads, queryRoots.tasks];

const LISTS: Record<ImportKindKey, () => QueryKey[]> = {
	users: () => [sharedKeys.memberLists(), sharedKeys.memberNames(), sharedKeys.memberSearches()],
	platform_contacts: () => [queryRoots.supply],
	suppliers: () => [queryRoots.purchase],
	products: () => [queryRoots.inventory],
	batches: () => [queryRoots.inventory],
	customers: customer,
	customer_accounts: customer,
	opening_receivables: openBills,
	opening_payables: openBills,
	leads: leadsBook,
	lead_follow_ups: leadsBook
};

/** Re-read after an import wrote something: the kind's lists and the import log. */
export const listsOf = (kind: ImportKindKey): QueryKey[] => [...LISTS[kind](), queryRoots.imports];
