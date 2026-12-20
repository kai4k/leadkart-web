/**
 * The Leads list's config (`ListConfig`, W3 lists spec §5): its filters, its sorts and its page-state filters, read by
 * `createListState` in the page and by the first screen's load. The leads list has one namespace in Go's list registry
 * (`crm.leads`).
 */
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import { CUSTOMER_WORDS } from '#lib/components/feedback/customer-words.ts';
import {
	LEAD_FILTER_FIELDS,
	LEAD_LIST_KEY,
	LEAD_PAGE_FILTERS,
	LEAD_URL_ACCEPT,
	LEAD_URL_FILTERS,
	type LeadMemberFilters,
	type LeadUrlFilters
} from './filter-fields';
import { validHandoverId } from './view-models';

/** Go's sorts of the ordinary list, in its order; "Newest first" is the default. */
const LEAD_SORT: ListSortSpec = {
	options: [
		{ value: 'created:desc', label: 'Newest first' },
		{ value: 'created:asc', label: 'Oldest first' },
		{ value: 'last_contacted:desc', label: 'Last contacted (recent first)' },
		{ value: 'last_contacted:asc', label: 'Last contacted (longest ago first)' },
		{ value: 'next_follow_up:asc', label: 'Next follow-up (soonest first)' },
		{ value: 'name:asc', label: 'Name A to Z' },
		{ value: 'name:desc', label: 'Name Z to A' },
		{ value: 'temperature:desc', label: 'Hottest first' }
	]
};
const NEWEST_ONLY: ListSortSpec = { options: [LEAD_SORT.options[0]] };
const OWN_STATEMENT_SOURCES = ['manual', 'imported'];

/**
 * A view served by a statement of its own offers only "Newest first" (Go's `x-view-sorts`): the pool, the handover
 * queue and a handover's book, `source=manual` or `source=imported` alone, and the customers with a gap (`missing`).
 */
export const leadSort = (
	view: string,
	url: Pick<URLSearchParams, 'get' | 'getAll'>
): ListSortSpec => {
	const dedicated =
		view === 'unassigned' ||
		view === 'handover' ||
		validHandoverId(url.get('handover') ?? undefined) !== undefined ||
		Object.hasOwn(CUSTOMER_WORDS, url.get('missing') ?? '') ||
		(url.getAll('source').length === 1 && OWN_STATEMENT_SOURCES.includes(url.get('source') ?? ''));
	return dedicated ? NEWEST_ONLY : LEAD_SORT;
};

export const LEADS_LIST: ListConfig<LeadUrlFilters, LeadMemberFilters> = {
	key: LEAD_LIST_KEY,
	fields: LEAD_FILTER_FIELDS,
	url: LEAD_URL_FILTERS,
	accept: LEAD_URL_ACCEPT,
	page: LEAD_PAGE_FILTERS,
	saved: {
		url: [
			'stage',
			'temperature',
			'source',
			'business_type',
			'medicine_system',
			'follow_up',
			'state',
			'pincode',
			'created_from',
			'created_to',
			'converted_from',
			'converted_to',
			'last_contacted_from',
			'last_contacted_to',
			'not_contacted_since',
			'has_phone',
			'has_gst',
			'has_drug_licence',
			'missing',
			'handover'
		],
		page: ['owner', 'team']
	},
	sort: leadSort
};
