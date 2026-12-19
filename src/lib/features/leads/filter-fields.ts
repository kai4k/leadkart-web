/** The filter bar of the leads list: static config, so the page stays declarative. The options are the enums Go accepts. */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import { CUSTOMER_WORDS } from '#lib/components/feedback/customer-words.ts';
import { missingOptions } from '#lib/components/feedback/missing-options.ts';
import type { PageFiltersSchema, UrlFilterAccept, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { GST_STATE_OPTIONS } from '#lib/utils/gst-states.ts';
import { PIN_PATTERN } from '#lib/utils/indian-formats.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import { leadStageSchema } from './schemas';
import {
	BUSINESS_TYPE_LABEL,
	FOLLOW_UP_LABEL,
	LEAD_SOURCE_LABEL,
	MEDICINE_SYSTEM_LABEL,
	STAGE_LABEL,
	TEMPERATURE_LABEL,
	TEMPERATURES,
	validHandoverId
} from './view-models';

/**
 * What the URL holds for the leads list (`leadListParams` reads them). A repeatable filter is a list (OR within it),
 * the rest one string. No owner, team or typed search: a member's id, a name and a phone never go into the address
 * bar, so they are the page's own state (`LeadMemberFilters`, the search box).
 */
export type LeadUrlFilters = {
	stage?: string[];
	temperature?: string[];
	source?: string[];
	state?: string[];
	city?: string[];
	district?: string[];
	pincode?: string[];
	business_type?: string[];
	medicine_system?: string[];
	product_range?: string[];
	dosage_form?: string[];
	created_from?: string;
	created_to?: string;
	converted_from?: string;
	converted_to?: string;
	last_contacted_from?: string;
	last_contacted_to?: string;
	not_contacted_since?: string;
	follow_up?: string;
	has_phone?: string;
	has_gst?: string;
	has_drug_licence?: string;
	/** a handover or bulk-call id ("the book X left", ADR 0077): a link, never a filter-bar field; shown as a chip */
	handover?: string;
	/** a customer gap an import left ("Complete your data" links here) */
	missing?: string;
};

/** The leads list's key in Go's list registry (one namespace for the list, its saved views and its exports). */
export const LEAD_LIST_KEY = 'crm.leads';

/**
 * The leads list's page-state filters: the owners and the team (membership ids, never the URL; a saved view may keep
 * them). The typed phone or name is the search box's own state (`createListSearch`).
 */
export type LeadMemberFilters = { owner?: string[]; team?: string };
export const LEAD_PAGE_FILTERS: PageFiltersSchema<LeadMemberFilters> = {
	owner: { type: 'string[]', label: 'Owner', member: true },
	team: { type: 'string', label: 'Team', member: true }
};

const optionsOf = (labels: Readonly<Record<string, string>>) =>
	Object.entries(labels).map(([value, label]) => ({ value, label }));

export const LEAD_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'stage',
		label: 'Stage',
		type: 'multi-select',
		options: leadStageSchema.options.map((s) => ({ value: s, label: STAGE_LABEL[s] }))
	},
	{
		key: 'temperature',
		label: 'Temperature',
		type: 'multi-select',
		options: TEMPERATURES.map((t) => ({ value: t, label: TEMPERATURE_LABEL[t] }))
	},
	{ key: 'source', label: 'Source', type: 'multi-select', options: optionsOf(LEAD_SOURCE_LABEL) },
	{ key: 'follow_up', label: 'Follow-up', type: 'select', options: optionsOf(FOLLOW_UP_LABEL) },
	{ key: 'state', label: 'State', type: 'multi-select', options: [...GST_STATE_OPTIONS] },
	{ key: 'city', label: 'City', type: 'multi-select', freeEntry: true },
	{ key: 'district', label: 'District', type: 'multi-select', freeEntry: true },
	{ key: 'pincode', label: 'Pincode', type: 'multi-select', freeEntry: true },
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
	{ key: 'product_range', label: 'Product range', type: 'multi-select', freeEntry: true },
	{ key: 'dosage_form', label: 'Dosage form', type: 'multi-select', freeEntry: true },
	{ key: 'created', label: 'Created', type: 'date-range', presets: DAY_PRESETS },
	{ key: 'converted', label: 'Converted', type: 'date-range', presets: DAY_PRESETS },
	{ key: 'last_contacted', label: 'Last contacted', type: 'date-range', presets: DAY_PRESETS },
	{ key: 'not_contacted_since', label: 'Not contacted since', type: 'date' },
	{ key: 'has_phone', label: 'Has a phone', type: 'boolean' },
	{ key: 'has_gst', label: 'Has a GSTIN', type: 'boolean' },
	{ key: 'has_drug_licence', label: 'Has a drug licence', type: 'boolean' },
	{ key: 'missing', label: 'Missing', type: 'select', options: missingOptions(CUSTOMER_WORDS) }
];

/** The URL's filters of the leads list: what `createUrlFilters` mirrors, and what the first screen's load reads. */
export const LEAD_URL_FILTERS: UrlFiltersSchema<LeadUrlFilters> = {
	stage: { type: 'string[]', label: 'Stage' },
	temperature: { type: 'string[]', label: 'Temperature' },
	source: { type: 'string[]', label: 'Source' },
	state: { type: 'string[]', label: 'State' },
	city: { type: 'string[]', label: 'City' },
	district: { type: 'string[]', label: 'District' },
	pincode: { type: 'string[]', label: 'Pincode' },
	business_type: { type: 'string[]', label: 'Business type' },
	medicine_system: { type: 'string[]', label: 'Medicine system' },
	product_range: { type: 'string[]', label: 'Product range' },
	dosage_form: { type: 'string[]', label: 'Dosage form' },
	created_from: { type: 'string', label: 'Created from' },
	created_to: { type: 'string', label: 'Created to' },
	converted_from: { type: 'string', label: 'Converted from' },
	converted_to: { type: 'string', label: 'Converted to' },
	last_contacted_from: { type: 'string', label: 'Last contacted from' },
	last_contacted_to: { type: 'string', label: 'Last contacted to' },
	not_contacted_since: { type: 'string', label: 'Not contacted since' },
	follow_up: { type: 'string', label: 'Follow-up' },
	has_phone: { type: 'string', label: 'Has a phone' },
	has_gst: { type: 'string', label: 'Has a GSTIN' },
	has_drug_licence: { type: 'string', label: 'Has a drug licence' },
	handover: { type: 'string', label: 'Handover' },
	missing: { type: 'string', label: 'Missing' }
};

/** The values the URL may hold: the bar's options, a six-digit pincode, and a handover id Go accepts. */
export const LEAD_URL_ACCEPT: UrlFilterAccept = {
	...filterAccept(LEAD_FILTER_FIELDS),
	pincode: (value) => PIN_PATTERN.test(value.trim()),
	handover: (value) => validHandoverId(value) !== undefined
};
