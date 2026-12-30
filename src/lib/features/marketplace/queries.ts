/**
 * TanStack Query reads for the marketplace screens. Keys are `['marketplace', ...]`; a buy re-reads the storefront, the
 * lead, the purchases and the account together (`marketplaceKeys.all` roots them all).
 */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	BrowseParams,
	MarketplaceLead,
	Purchase,
	PurchaseListParams,
	WalletEntry,
	WalletEntryParams
} from './schemas';

export const marketplaceKeys = {
	all: queryRoots.marketplace,
	leads: (params: BrowseParams) => [...marketplaceKeys.all, 'leads', params] as const,
	leadsRoot: () => [...marketplaceKeys.all, 'leads'] as const,
	lead: (id: string) => [...marketplaceKeys.all, 'lead', id] as const,
	purchases: (params: PurchaseListParams) => [...marketplaceKeys.all, 'purchases', params] as const,
	purchasesRoot: () => [...marketplaceKeys.all, 'purchases'] as const,
	purchase: (id: string) => [...marketplaceKeys.all, 'purchase', id] as const,
	wallet: () => [...marketplaceKeys.all, 'wallet'] as const,
	walletEntries: (params: WalletEntryParams) =>
		[...marketplaceKeys.all, 'wallet-entries', params] as const
};

type PageRead = { cursor: string | undefined; signal: AbortSignal };

// ── The storefront ──────────────────────────────────────────────────

/** The storefront's read: its key and its page read (the list's query, and the first screen the load reads). */
export const browseRead = (params: BrowseParams, via?: LoadTransport) => ({
	queryKey: marketplaceKeys.leads(params),
	queryFn: ({ cursor, signal }: PageRead) => api.browseLeads({ ...params, cursor }, signal, via)
});

/** The cards, loaded as the list scrolls (keyset). `enabled` holds it back (no permission: nothing to ask). */
export function browseList(
	getParams: () => BrowseParams,
	enabled: () => boolean = () => true
): InfiniteList<MarketplaceLead, api.BrowseMeta> {
	return createInfiniteList<MarketplaceLead, api.BrowseMeta>({
		read: () => browseRead(getParams()),
		enabled
	});
}

export function leadDetailQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: marketplaceKeys.lead(getId()),
		queryFn: ({ signal }) => api.getLead(getId(), signal),
		enabled: Boolean(getId())
	}));
}

// ── Purchases ───────────────────────────────────────────────────────

export const purchasesRead = (params: PurchaseListParams, via?: LoadTransport) => ({
	queryKey: marketplaceKeys.purchases(params),
	queryFn: ({ cursor, signal }: PageRead) => api.listPurchases({ ...params, cursor }, signal, via)
});

export function purchasesList(
	getParams: () => PurchaseListParams,
	enabled: () => boolean = () => true
): InfiniteList<Purchase> {
	return createInfiniteList<Purchase>({ read: () => purchasesRead(getParams()), enabled });
}

export function purchaseQuery(getId: () => string, enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: marketplaceKeys.purchase(getId()),
		queryFn: ({ signal }) => api.getPurchase(getId(), signal),
		enabled: enabled() && Boolean(getId())
	}));
}

// ── The lead account ────────────────────────────────────────────────

export const walletRead = (via?: LoadTransport) => ({
	queryKey: marketplaceKeys.wallet(),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getWallet(signal, via)
});

/** The account: its allowance, its day's cap, what blocks buying. One read for the banner, the cards and the buy. */
export function walletQuery(enabled: () => boolean = () => true) {
	return createQuery(() => ({ ...walletRead(), enabled: enabled() }));
}

export const walletEntriesRead = (params: WalletEntryParams, via?: LoadTransport) => ({
	queryKey: marketplaceKeys.walletEntries(params),
	queryFn: ({ cursor, signal }: PageRead) =>
		api.listWalletEntries({ ...params, cursor }, signal, via)
});

export function walletEntriesList(
	getParams: () => WalletEntryParams,
	enabled: () => boolean = () => true
): InfiniteList<WalletEntry> {
	return createInfiniteList<WalletEntry>({ read: () => walletEntriesRead(getParams()), enabled });
}
