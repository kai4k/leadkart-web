/**
 * The filter bar of the storefront: static config. The options are the enums Go accepts (`GET /marketplace/leads`);
 * places are typed (the names a card shows), the profile fields share the Leads wording (`lead-profile-labels`).
 */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { UrlFilterAccept, UrlFiltersSchema } from '#lib/hooks/index.ts';
import {
	BUSINESS_TYPE_LABEL,
	BUY_TIMELINE_LABEL,
	MEDICINE_SYSTEM_LABEL,
	ORDER_VALUE_LABEL
} from '#lib/utils/lead-profile-labels.ts';
import { TIER_OPTIONS } from './view-models';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';

/** What the URL holds for the storefront (`browseParams` reads it). A repeatable filter is a list (any of). */
export type MarketplaceUrlFilters = {
	state?: string[];
	district?: string[];
	city?: string[];
	pincode_prefix?: string[];
	business_type?: string[];
	medicine_system?: string[];
	order_value?: string[];
	buy_timeline?: string[];
	tier?: string[];
	product_ranges?: string[];
	dosage_forms?: string[];
	has_drug_licence?: string;
	has_gst?: string;
	gst_verified?: string;
	exclusive?: string;
	/** the list price bounds, in paisa (the bar types rupees) */
	price_min?: string;
	price_max?: string;
	verified_within_days?: string;
	slots_min?: string;
};

/** Go's list key (`x-list-key`): the storefront's namespace in the list registry. */
export const MARKETPLACE_LIST_KEY = 'platform.marketplace_leads';

const optionsOf = (labels: Readonly<Record<string, string>>) =>
	Object.entries(labels).map(([value, label]) => ({ value, label }));

export const MARKETPLACE_FILTER_FIELDS: FilterBarField[] = [
	{ key: 'state', label: 'State', type: 'multi-select', freeEntry: true },
	{ key: 'district', label: 'District', type: 'multi-select', freeEntry: true },
	{ key: 'city', label: 'City', type: 'multi-select', freeEntry: true },
	{ key: 'pincode_prefix', label: 'Pincode starts with', type: 'multi-select', freeEntry: true },
	{
		key: 'business_type',
		label: 'Business type',
		type: 'multi-select',
		options: optionsOf(BUSINESS_TYPE_LABEL)
	},
	{
		key: 'medicine_system',
		label: 'Medicine system',
		type: 'multi-select',
		options: optionsOf(MEDICINE_SYSTEM_LABEL)
	},
	{
		key: 'order_value',
		label: 'Order value',
		type: 'multi-select',
		options: optionsOf(ORDER_VALUE_LABEL)
	},
	{
		key: 'buy_timeline',
		label: 'Buys',
		type: 'multi-select',
		options: optionsOf(BUY_TIMELINE_LABEL)
	},
	{ key: 'tier', label: 'Tier', type: 'multi-select', options: TIER_OPTIONS },
	{ key: 'product_ranges', label: 'Product range', type: 'multi-select', freeEntry: true },
	{ key: 'dosage_forms', label: 'Dosage form', type: 'multi-select', freeEntry: true },
	{ key: 'has_drug_licence', label: 'Has a drug licence', type: 'boolean' },
	{ key: 'has_gst', label: 'Has a GSTIN', type: 'boolean' },
	{ key: 'gst_verified', label: 'GST verified', type: 'boolean' },
	{ key: 'exclusive', label: 'Exclusive', type: 'boolean' },
	{ key: 'price', label: 'List price', type: 'amount-range' },
	{
		key: 'verified_within_days',
		label: 'Verified within',
		type: 'select',
		options: [
			{ value: '7', label: '7 days' },
			{ value: '30', label: '30 days' },
			{ value: '90', label: '90 days' }
		]
	},
	{
		key: 'slots_min',
		label: 'Slots left',
		type: 'select',
		options: [
			{ value: '1', label: '1 or more' },
			{ value: '2', label: '2 or more' },
			{ value: '3', label: '3 or more' }
		]
	}
];

const URL_FIELD = (label: string) => ({ type: 'string[]' as const, label });
const URL_VALUE = (label: string) => ({ type: 'string' as const, label });

export const MARKETPLACE_URL_FILTERS: UrlFiltersSchema<MarketplaceUrlFilters> = {
	state: URL_FIELD('State'),
	district: URL_FIELD('District'),
	city: URL_FIELD('City'),
	pincode_prefix: URL_FIELD('Pincode starts with'),
	business_type: URL_FIELD('Business type'),
	medicine_system: URL_FIELD('Medicine system'),
	order_value: URL_FIELD('Order value'),
	buy_timeline: URL_FIELD('Buys'),
	tier: URL_FIELD('Tier'),
	product_ranges: URL_FIELD('Product range'),
	dosage_forms: URL_FIELD('Dosage form'),
	has_drug_licence: URL_VALUE('Has a drug licence'),
	has_gst: URL_VALUE('Has a GSTIN'),
	gst_verified: URL_VALUE('GST verified'),
	exclusive: URL_VALUE('Exclusive'),
	price_min: URL_VALUE('List price from'),
	price_max: URL_VALUE('List price to'),
	verified_within_days: URL_VALUE('Verified within'),
	slots_min: URL_VALUE('Slots left')
};

/** The values the URL may hold: the bar's options, `true`, whole paisa, and three digits for a pincode prefix. */
export const MARKETPLACE_URL_ACCEPT: UrlFilterAccept = {
	...filterAccept(MARKETPLACE_FILTER_FIELDS),
	pincode_prefix: (value) => /^\d{3}$/.test(value.trim())
};

// ── My purchases ────────────────────────────────────────────────────

export type PurchaseUrlFilters = {
	state?: string[];
	pricing_mode?: string[];
	tier?: string[];
	purchased_from?: string;
	purchased_to?: string;
};

export const PURCHASE_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'state',
		label: 'State',
		type: 'multi-select',
		options: [
			{ value: 'pending', label: 'Confirming' },
			{ value: 'confirmed', label: 'Bought' },
			{ value: 'failed', label: 'Failed' }
		]
	},
	{
		key: 'pricing_mode',
		label: 'Price',
		type: 'multi-select',
		options: [
			{ value: 'complimentary', label: 'Free during pilot' },
			{ value: 'paid', label: 'Paid' }
		]
	},
	{ key: 'tier', label: 'Tier', type: 'multi-select', options: TIER_OPTIONS },
	{ key: 'purchased', label: 'Bought on', type: 'date-range', presets: DAY_PRESETS }
];

export const PURCHASE_URL_FILTERS: UrlFiltersSchema<PurchaseUrlFilters> = {
	state: URL_FIELD('State'),
	pricing_mode: URL_FIELD('Price'),
	tier: URL_FIELD('Tier'),
	purchased_from: URL_VALUE('Bought from'),
	purchased_to: URL_VALUE('Bought to')
};

export const PURCHASE_URL_ACCEPT: UrlFilterAccept = filterAccept(PURCHASE_FILTER_FIELDS);

// ── The statement ───────────────────────────────────────────────────

export type WalletUrlFilters = { kind?: string[]; at_from?: string; at_to?: string };

export const WALLET_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'kind',
		label: 'Kind',
		type: 'multi-select',
		options: [
			{ value: 'complimentary_use', label: 'Free lead' },
			{ value: 'charge', label: 'Purchase' }
		]
	},
	{ key: 'at', label: 'Date', type: 'date-range', presets: DAY_PRESETS }
];

export const WALLET_URL_FILTERS: UrlFiltersSchema<WalletUrlFilters> = {
	kind: URL_FIELD('Kind'),
	at_from: URL_VALUE('From'),
	at_to: URL_VALUE('To')
};

export const WALLET_URL_ACCEPT: UrlFilterAccept = filterAccept(WALLET_FILTER_FIELDS);
