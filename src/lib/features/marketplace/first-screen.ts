/**
 * What the Marketplace's first screen reads on the server (`#lib/api/first-screen.ts`): the open view's first page (the
 * storefront with the filters and sort its URL holds, the purchases, the statement) and the account the banner reads.
 * The same key + read pair as the components' queries, so the rows are in the HTML.
 */
import { seedList, seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { canAny, P, type Capabilities } from '#lib/features/auth/index.ts';
import { readListSort, readUrlFilters } from '#lib/hooks/index.ts';
import {
	MARKETPLACE_URL_ACCEPT,
	MARKETPLACE_URL_FILTERS,
	PURCHASE_URL_ACCEPT,
	PURCHASE_URL_FILTERS,
	WALLET_URL_ACCEPT,
	WALLET_URL_FILTERS
} from './filter-fields';
import { MARKETPLACE_BROWSE_SORT, PURCHASES_SORT, WALLET_ENTRIES_SORT } from './list-config';
import { browseRead, purchasesRead, walletEntriesRead, walletRead } from './queries';
import { browseParams, purchaseListParams, walletEntryParams } from './view-models';
import type { MarketView } from './views';

type Caps = Capabilities | null | undefined;

export function marketplaceFirstScreen({
	data,
	url,
	params,
	via
}: FirstScreenContext<
	{ capabilities?: Caps; inTenantContext?: boolean },
	{ view: string }
>): Seed[] {
	const can = (...p: string[]) => canAny(data.capabilities, p, data.inTenantContext === true);
	const view = params.view as MarketView;
	const account = can(P.marketplaceWalletRead) ? [seedQuery(walletRead(via))] : [];
	if (view === 'browse' && can(P.marketplaceLeadsBrowse)) {
		const filters = readUrlFilters(MARKETPLACE_URL_FILTERS, url.searchParams, {
			accept: MARKETPLACE_URL_ACCEPT
		});
		const sort = readListSort(MARKETPLACE_BROWSE_SORT, url.searchParams);
		return [...account, seedList(browseRead(browseParams(filters, undefined, sort), via))];
	}
	if (view === 'purchases' && can(P.marketplacePurchasesRead)) {
		const filters = readUrlFilters(PURCHASE_URL_FILTERS, url.searchParams, {
			accept: PURCHASE_URL_ACCEPT
		});
		const sort = readListSort(PURCHASES_SORT, url.searchParams);
		return [seedList(purchasesRead(purchaseListParams(filters, undefined, sort), via))];
	}
	if (view === 'wallet' && can(P.marketplaceWalletRead)) {
		const filters = readUrlFilters(WALLET_URL_FILTERS, url.searchParams, {
			accept: WALLET_URL_ACCEPT
		});
		const sort = readListSort(WALLET_ENTRIES_SORT, url.searchParams);
		return [...account, seedList(walletEntriesRead(walletEntryParams(filters, sort), via))];
	}
	return [];
}
