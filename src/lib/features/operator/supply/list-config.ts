/** The Supply lists: exactly the sorts Go offers each, the default first. No person filters. */
import type { ListConfig } from '#lib/components/data/list-config.ts';
import type { ListSortSpec } from '#lib/hooks/index.ts';
import {
	CATALOGUE_FILTER_FIELDS,
	CATALOGUE_URL_ACCEPT,
	CATALOGUE_URL_FILTERS,
	type CatalogueUrlFilters,
	CONTACT_FILTER_FIELDS,
	CONTACT_URL_ACCEPT,
	CONTACT_URL_FILTERS,
	type ContactUrlFilters,
	PILOT_FILTER_FIELDS,
	PILOT_URL_ACCEPT,
	PILOT_URL_FILTERS,
	type PilotUrlFilters
} from './filter-fields';

const BY_ADDED: ListSortSpec['options'] = [
	{ value: 'created_at:asc', label: 'Oldest first' },
	{ value: 'created_at:desc', label: 'Newest' }
];

export const SUPPLY_CONTACTS_SORT: ListSortSpec = { options: BY_ADDED };
export const SUPPLY_QUEUE_SORT: ListSortSpec = {
	options: [...BY_ADDED, { value: 'callback_at:asc', label: 'Callback soonest' }]
};

/**
 * The queue and the contacts are one Go list, so one config: the queue offers more sorts, and shows fewer of the
 * filters (`QUEUE_FILTER_FIELDS`).
 */
export const SUPPLY_CONTACTS_LIST: ListConfig<ContactUrlFilters> = {
	key: 'platform.unverified_contacts',
	fields: CONTACT_FILTER_FIELDS,
	url: CONTACT_URL_FILTERS,
	accept: CONTACT_URL_ACCEPT,
	saved: { url: ['state', 'callback_due', 'created_from', 'created_to'] },
	sort: (view) => (view === 'queue' ? SUPPLY_QUEUE_SORT : SUPPLY_CONTACTS_SORT)
};

export const SUPPLY_UPLOADS_SORT: ListSortSpec = {
	options: [
		{ value: 'uploaded_at:desc', label: 'Newest' },
		{ value: 'uploaded_at:asc', label: 'Oldest first' }
	]
};

export const SUPPLY_PILOTS_SORT: ListSortSpec = {
	options: [
		{ value: 'allowance_used:desc', label: 'Most used' },
		{ value: 'ends_on:asc', label: 'Ending soonest' },
		{ value: 'company_name:asc', label: 'Name' }
	]
};

export const SUPPLY_PILOTS_LIST: ListConfig<PilotUrlFilters> = {
	key: 'platform.lead_entitlements',
	fields: PILOT_FILTER_FIELDS,
	url: PILOT_URL_FILTERS,
	accept: PILOT_URL_ACCEPT,
	saved: { url: ['mode', 'ended'] },
	sort: SUPPLY_PILOTS_SORT
};

export const SUPPLY_CATALOGUE_SORT: ListSortSpec = {
	options: [
		{ value: 'last_verified_at:desc', label: 'Newest' },
		{ value: 'purchase_count:desc', label: 'Most bought' },
		{ value: 'slots:asc', label: 'Fewest slots' }
	]
};

export const SUPPLY_CATALOGUE_LIST: ListConfig<CatalogueUrlFilters> = {
	key: 'platform.catalogue_leads',
	fields: CATALOGUE_FILTER_FIELDS,
	url: CATALOGUE_URL_FILTERS,
	accept: CATALOGUE_URL_ACCEPT,
	saved: {
		url: [
			'listing_state',
			'availability',
			'tier',
			'verified_via',
			'gst_verified',
			'verified_from',
			'verified_to'
		]
	},
	sort: SUPPLY_CATALOGUE_SORT
};
