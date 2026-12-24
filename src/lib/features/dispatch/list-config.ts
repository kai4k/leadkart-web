/**
 * The consignment notes list's config (`ListConfig`, W3 lists spec §5): Go's `dispatch.consignment_notes` list
 * (ADR 0089). The view is Go's `status`, so the bar has no status field; courier and failure reason are as recorded on
 * the note (typed values); the owner and the team are the page's own state (a member's id never goes in the URL).
 */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import type { PageFiltersSchema, UrlFiltersSchema } from '#lib/hooks/index.ts';
import type { DispatchPageFilters, DispatchUrlFilters } from './view-models';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';

const SORT: ListSortSpec = {
	options: [
		{ value: 'created:desc', label: 'Newest first' },
		{ value: 'dispatched:desc', label: 'Recently dispatched first' },
		{ value: 'expected_delivery:asc', label: 'Expected delivery (soonest first)' }
	]
};

export const DISPATCH_FILTER_FIELDS: FilterBarField[] = [
	{ key: 'carrier', label: 'Courier', type: 'multi-select', freeEntry: true },
	{ key: 'failure_reason', label: 'Failure reason', type: 'multi-select', freeEntry: true },
	{ key: 'created', label: 'Created', type: 'date-range', presets: DAY_PRESETS },
	{ key: 'dispatched', label: 'Dispatched', type: 'date-range', presets: DAY_PRESETS },
	{
		key: 'eway',
		label: 'E-way bill',
		type: 'select',
		options: [
			{ value: 'missing', label: 'Missing' },
			{ value: 'recorded', label: 'Recorded' }
		]
	}
];

const URL_FILTERS: UrlFiltersSchema<DispatchUrlFilters> = {
	carrier: { type: 'string[]', label: 'Courier' },
	failure_reason: { type: 'string[]', label: 'Failure reason' },
	created_from: { type: 'string', label: 'Created from' },
	created_to: { type: 'string', label: 'Created to' },
	dispatched_from: { type: 'string', label: 'Dispatched from' },
	dispatched_to: { type: 'string', label: 'Dispatched to' },
	eway: { type: 'string', label: 'E-way bill' }
};

const PAGE_FILTERS: PageFiltersSchema<DispatchPageFilters> = {
	owner: { type: 'string[]', label: 'Owner', member: true },
	team: { type: 'string', label: 'Team', member: true }
};

export const DISPATCH_LIST: ListConfig<DispatchUrlFilters, DispatchPageFilters> = {
	// Go's list registry key (`x-list-key`)
	key: 'dispatch.consignment_notes',
	fields: DISPATCH_FILTER_FIELDS,
	url: URL_FILTERS,
	accept: filterAccept(DISPATCH_FILTER_FIELDS),
	page: PAGE_FILTERS,
	saved: {
		url: ['created_from', 'created_to', 'dispatched_from', 'dispatched_to'],
		page: ['owner', 'team']
	},
	sort: SORT
};
