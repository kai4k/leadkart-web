/** The filter bar of the leads list: static config, so the page stays declarative. The options are the enums Go accepts. */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import { CUSTOMER_WORDS } from '#lib/components/feedback/customer-words.ts';
import { missingOptions } from '#lib/components/feedback/missing-options.ts';
import type { PageFiltersSchema, UrlFilterAccept, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { leadStageSchema } from './schemas';
import {
	LEAD_SOURCE_LABEL,
	STAGE_LABEL,
	TEMPERATURE_LABEL,
	TEMPERATURES,
	validHandoverId
} from './view-models';

/**
 * What the URL holds for the leads list (every value a string; `leadListParams` reads them). No owner and no name
 * search: a member's id and a contact's name never go into the address bar, so they are the page's own state.
 */
export type LeadUrlFilters = {
	stage?: string;
	temperature?: string;
	source?: string;
	/** a handover or bulk-call id ("the book X left", ADR 0077): a link, never a filter-bar field; shown as a chip */
	handover?: string;
	/** a customer gap an import left ("Complete your data" links here) */
	missing?: string;
};

/** The leads list's key in Go's list registry (one namespace for the list, its saved views and its exports). */
export const LEAD_LIST_KEY = 'crm.leads';

/** The leads list's page-state filters: the owner (a membership id, never the URL; a saved view may keep it). */
export type LeadOwnerFilter = { owner: string | undefined };
export const LEAD_PAGE_FILTERS: PageFiltersSchema<LeadOwnerFilter> = {
	owner: { type: 'string', label: 'Owner', member: true }
};

export const LEAD_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'stage',
		label: 'Stage',
		type: 'select',
		options: leadStageSchema.options.map((s) => ({ value: s, label: STAGE_LABEL[s] }))
	},
	{
		key: 'temperature',
		label: 'Temperature',
		type: 'select',
		options: TEMPERATURES.map((t) => ({ value: t, label: TEMPERATURE_LABEL[t] }))
	},
	{
		key: 'source',
		label: 'Source',
		type: 'select',
		options: Object.entries(LEAD_SOURCE_LABEL).map(([value, label]) => ({ value, label }))
	},
	{
		key: 'missing',
		label: 'Missing',
		type: 'select',
		options: missingOptions(CUSTOMER_WORDS)
	}
];

/** The URL's filters of the leads list: what `createUrlFilters` mirrors, and what the first screen's load reads. */
export const LEAD_URL_FILTERS: UrlFiltersSchema<LeadUrlFilters> = {
	stage: { type: 'string', label: 'Stage' },
	temperature: { type: 'string', label: 'Temperature' },
	source: { type: 'string', label: 'Source' },
	handover: { type: 'string', label: 'Handover' },
	missing: { type: 'string', label: 'Missing' }
};

/** The values the URL may hold: the bar's options, and a handover id Go accepts. */
export const LEAD_URL_ACCEPT: UrlFilterAccept = {
	...filterAccept(LEAD_FILTER_FIELDS),
	handover: (value) => validHandoverId(value) !== undefined
};
