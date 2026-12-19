/** The Supply lists: exactly the sorts Go offers each, the default first. No person filters. */
import type { ListConfig } from '#lib/components/data/list-config.ts';
import type { ListSortSpec } from '#lib/hooks/index.ts';
import {
	CONTACT_FILTER_FIELDS,
	CONTACT_URL_ACCEPT,
	CONTACT_URL_FILTERS,
	QUEUE_FILTER_FIELDS,
	QUEUE_URL_ACCEPT,
	QUEUE_URL_FILTERS,
	type ContactUrlFilters
} from './filter-fields';

const BY_ADDED: ListSortSpec['options'] = [
	{ value: 'created_at:asc', label: 'Oldest first' },
	{ value: 'created_at:desc', label: 'Newest' }
];

export const SUPPLY_CONTACTS_SORT: ListSortSpec = { options: BY_ADDED };
export const SUPPLY_QUEUE_SORT: ListSortSpec = {
	options: [...BY_ADDED, { value: 'callback_at:asc', label: 'Callback soonest' }]
};

export const SUPPLY_QUEUE_LIST: ListConfig<ContactUrlFilters> = {
	key: 'platform.unverified_contacts',
	fields: QUEUE_FILTER_FIELDS,
	url: QUEUE_URL_FILTERS,
	accept: QUEUE_URL_ACCEPT,
	sort: SUPPLY_QUEUE_SORT
};

export const SUPPLY_CONTACTS_LIST: ListConfig<ContactUrlFilters> = {
	key: 'platform.unverified_contacts',
	fields: CONTACT_FILTER_FIELDS,
	url: CONTACT_URL_FILTERS,
	accept: CONTACT_URL_ACCEPT,
	sort: SUPPLY_CONTACTS_SORT
};
