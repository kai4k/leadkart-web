/**
 * The marketplace lists' config (`ListConfig`): the storefront's filters and the sorts Go offers each list, read by
 * `createListState` in the page and by the first screen's load. No person filters: nothing here names a member.
 */
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import {
	MARKETPLACE_FILTER_FIELDS,
	MARKETPLACE_LIST_KEY,
	MARKETPLACE_URL_ACCEPT,
	MARKETPLACE_URL_FILTERS,
	PURCHASE_FILTER_FIELDS,
	PURCHASE_URL_ACCEPT,
	PURCHASE_URL_FILTERS,
	WALLET_FILTER_FIELDS,
	WALLET_URL_ACCEPT,
	WALLET_URL_FILTERS,
	type MarketplaceUrlFilters,
	type PurchaseUrlFilters,
	type WalletUrlFilters
} from './filter-fields';

/** Exactly Go's offered browse sorts (`GET /marketplace/leads`), "Newest" first. */
export const MARKETPLACE_BROWSE_SORT: ListSortSpec = {
	options: [
		{ value: 'last_verified_at:desc', label: 'Newest' },
		{ value: 'price:asc', label: 'Price, low to high' },
		{ value: 'price:desc', label: 'Price, high to low' },
		{ value: 'slots:desc', label: 'Most slots left' },
		{ value: 'order_value:desc', label: 'Highest order value' }
	]
};

export const PURCHASES_SORT: ListSortSpec = {
	options: [
		{ value: 'purchased_at:desc', label: 'Newest' },
		{ value: 'purchased_at:asc', label: 'Oldest' }
	]
};

export const WALLET_ENTRIES_SORT: ListSortSpec = {
	options: [
		{ value: 'at:desc', label: 'Newest' },
		{ value: 'at:asc', label: 'Oldest' }
	]
};

export const MARKETPLACE_LIST: ListConfig<MarketplaceUrlFilters> = {
	key: MARKETPLACE_LIST_KEY,
	fields: MARKETPLACE_FILTER_FIELDS,
	url: MARKETPLACE_URL_FILTERS,
	accept: MARKETPLACE_URL_ACCEPT,
	saved: {
		alerts: true,
		url: [
			'pincode_prefix',
			'business_type',
			'medicine_system',
			'order_value',
			'buy_timeline',
			'tier',
			'has_drug_licence',
			'has_gst',
			'gst_verified',
			'exclusive',
			'price_min',
			'price_max',
			'verified_within_days',
			'slots_min'
		],
		max: { price_min: 999_999_999, price_max: 999_999_999 }
	},
	sort: MARKETPLACE_BROWSE_SORT
};

export const PURCHASES_LIST: ListConfig<PurchaseUrlFilters> = {
	key: 'platform.marketplace_purchases',
	fields: PURCHASE_FILTER_FIELDS,
	url: PURCHASE_URL_FILTERS,
	accept: PURCHASE_URL_ACCEPT,
	saved: { url: ['state', 'pricing_mode', 'tier', 'purchased_from', 'purchased_to'] },
	sort: PURCHASES_SORT
};

export const WALLET_LIST: ListConfig<WalletUrlFilters> = {
	key: 'platform.lead_wallet_entries',
	fields: WALLET_FILTER_FIELDS,
	url: WALLET_URL_FILTERS,
	accept: WALLET_URL_ACCEPT,
	saved: { url: ['kind', 'at_from', 'at_to'] },
	sort: WALLET_ENTRIES_SORT
};
