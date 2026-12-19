/** The filter bars of the queue and the contacts list: the filters Go accepts (`GET /platform/unverified-contacts`). */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { UrlFilterAccept, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { GST_STATE_OPTIONS } from '#lib/utils/gst-states.ts';
import { CONTACT_STATE_LABEL, TIER_LABEL } from './view-models';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';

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
	{ key: 'city', label: 'City', type: 'text', maxLength: 100 },
	{ key: 'created', label: 'Added', type: 'date-range', presets: DAY_PRESETS }
];

export const CONTACT_URL_FILTERS: UrlFiltersSchema<ContactUrlFilters> = {
	state: { type: 'string[]', label: 'Status' },
	callback_due: { type: 'string', label: 'Callback due' },
	state_geo: { type: 'string', label: 'State' },
	city: { type: 'string', label: 'City' },
	created_from: { type: 'string', label: 'Added from' },
	created_to: { type: 'string', label: 'Added to' }
};

export const CONTACT_URL_ACCEPT: UrlFilterAccept = filterAccept(CONTACT_FILTER_FIELDS);

export type PilotUrlFilters = {
	mode?: string[];
	ended?: string;
};

export const PILOT_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'mode',
		label: 'Buys',
		type: 'multi-select',
		options: [
			{ value: 'complimentary', label: 'Free' },
			{ value: 'paid', label: 'Paid' }
		]
	},
	{ key: 'ended', label: 'End date passed', type: 'boolean' }
];

export const PILOT_URL_FILTERS: UrlFiltersSchema<PilotUrlFilters> = {
	mode: { type: 'string[]', label: 'Buys' },
	ended: { type: 'string', label: 'End date passed' }
};

export const PILOT_URL_ACCEPT: UrlFilterAccept = filterAccept(PILOT_FILTER_FIELDS);

export type CatalogueUrlFilters = {
	listing_state?: string[];
	availability?: string[];
	tier?: string[];
	verified_via?: string[];
	gst_verified?: string;
	verified_from?: string;
	verified_to?: string;
};

export const CATALOGUE_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'listing_state',
		label: 'Listing',
		type: 'multi-select',
		options: [
			{ value: 'listed', label: 'Listed' },
			{ value: 'unlisted', label: 'Unlisted' }
		]
	},
	{
		key: 'availability',
		label: 'Availability',
		type: 'multi-select',
		options: [
			{ value: 'open', label: 'Open' },
			{ value: 'sold_out', label: 'Sold out' }
		]
	},
	{
		key: 'tier',
		label: 'Tier',
		type: 'multi-select',
		options: Object.entries(TIER_LABEL).map(([value, label]) => ({ value, label }))
	},
	{
		key: 'verified_via',
		label: 'Verified',
		type: 'multi-select',
		options: [
			{ value: 'call', label: 'By a call' },
			{ value: 'batch', label: 'With an upload' }
		]
	},
	{ key: 'gst_verified', label: 'GST verified', type: 'boolean' },
	{ key: 'verified', label: 'Verified on', type: 'date-range', presets: DAY_PRESETS }
];

export const CATALOGUE_URL_FILTERS: UrlFiltersSchema<CatalogueUrlFilters> = {
	listing_state: { type: 'string[]', label: 'Listing' },
	availability: { type: 'string[]', label: 'Availability' },
	tier: { type: 'string[]', label: 'Tier' },
	verified_via: { type: 'string[]', label: 'Verified' },
	gst_verified: { type: 'string', label: 'GST verified' },
	verified_from: { type: 'string', label: 'Verified from' },
	verified_to: { type: 'string', label: 'Verified to' }
};

export const CATALOGUE_URL_ACCEPT: UrlFilterAccept = filterAccept(CATALOGUE_FILTER_FIELDS);
