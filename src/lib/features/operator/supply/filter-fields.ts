/** The filter bars of the queue and the contacts list: the filters Go accepts (`GET /platform/unverified-contacts`). */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { UrlFilterAccept, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { GST_STATE_OPTIONS } from '#lib/utils/gst-states.ts';
import { CONTACT_STATE_LABEL } from './view-models';

export type ContactUrlFilters = {
	state?: string[];
	callback_due?: string;
	state_geo?: string;
	city?: string;
	created_from?: string;
	created_to?: string;
};

const CALLBACK_DUE: FilterBarField = {
	key: 'callback_due',
	label: 'Callback due',
	type: 'boolean'
};

export const QUEUE_FILTER_FIELDS: FilterBarField[] = [CALLBACK_DUE];

export const CONTACT_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'state',
		label: 'Status',
		type: 'multi-select',
		options: Object.entries(CONTACT_STATE_LABEL).map(([value, label]) => ({ value, label }))
	},
	CALLBACK_DUE,
	{
		key: 'state_geo',
		label: 'State',
		type: 'select',
		// Go matches the state's NAME as typed on the contact, not its GST code
		options: GST_STATE_OPTIONS.map((s) => ({ value: s.label, label: s.label }))
	},
	{ key: 'created', label: 'Added', type: 'date-range' }
];

export const QUEUE_URL_FILTERS: UrlFiltersSchema<ContactUrlFilters> = {
	callback_due: { type: 'string', label: 'Callback due' }
};

export const CONTACT_URL_FILTERS: UrlFiltersSchema<ContactUrlFilters> = {
	state: { type: 'string[]', label: 'Status' },
	callback_due: { type: 'string', label: 'Callback due' },
	state_geo: { type: 'string', label: 'State' },
	created_from: { type: 'string', label: 'Added from' },
	created_to: { type: 'string', label: 'Added to' }
};

export const QUEUE_URL_ACCEPT: UrlFilterAccept = filterAccept(QUEUE_FILTER_FIELDS);
export const CONTACT_URL_ACCEPT: UrlFilterAccept = filterAccept(CONTACT_FILTER_FIELDS);
