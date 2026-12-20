/**
 * The follow-ups worklist's config (`ListConfig`, W3 lists spec §5): Go's `crm.follow_ups` list. Read by
 * `createListState` in the page and by the first screen's load. The bucket (Overdue, Today, Upcoming) and a date range
 * are two fields of one bar; the owners and the team are the page's own state (a member's id never goes in the URL).
 */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import type { PageFiltersSchema, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { REMINDER_TYPES, reminderTypeLabel } from '#lib/utils/reminder-type.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import {
	DUE_BUCKETS,
	DUE_LABEL,
	type FollowUpPageFilters,
	type FollowUpUrlFilters
} from './view-models';

const FOLLOW_UPS_LIST_KEY = 'crm.follow_ups';

export const FOLLOW_UP_SORT: ListSortSpec = {
	options: [
		{ value: 'due:asc', label: 'Due soonest' },
		{ value: 'due:desc', label: 'Due latest' }
	]
};

export const FOLLOW_UP_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'due',
		label: 'Due',
		type: 'select',
		options: DUE_BUCKETS.map((b) => ({ value: b, label: DUE_LABEL[b] }))
	},
	{ key: 'due_range', label: 'Due between', type: 'date-range', presets: DAY_PRESETS },
	{
		key: 'type',
		label: 'Type',
		type: 'multi-select',
		options: REMINDER_TYPES.map((t) => ({ value: t, label: reminderTypeLabel(t) }))
	}
];

export const FOLLOW_UP_URL_FILTERS: UrlFiltersSchema<FollowUpUrlFilters> = {
	due: { type: 'string', label: 'Due' },
	due_range_from: { type: 'string', label: 'Due from' },
	due_range_to: { type: 'string', label: 'Due to' },
	type: { type: 'string[]', label: 'Type' }
};

/** Owners and team: page state. The typed phone or name is the search box's own (`createListSearch`). */
const PAGE_FILTERS: PageFiltersSchema<Pick<FollowUpPageFilters, 'owner' | 'team'>> = {
	owner: { type: 'string[]', label: 'Owner', member: true },
	team: { type: 'string', label: 'Team', member: true }
};

export const FOLLOW_UPS_LIST: ListConfig<
	FollowUpUrlFilters,
	Pick<FollowUpPageFilters, 'owner' | 'team'>
> = {
	key: FOLLOW_UPS_LIST_KEY,
	fields: FOLLOW_UP_FILTER_FIELDS,
	url: FOLLOW_UP_URL_FILTERS,
	accept: filterAccept(FOLLOW_UP_FILTER_FIELDS),
	page: PAGE_FILTERS,
	saved: {
		url: ['type', 'due', 'due_range_from', 'due_range_to'],
		// Go stores the range under its own query's names
		as: { due_range_from: 'due_from', due_range_to: 'due_to' },
		page: ['owner', 'team']
	},
	sort: FOLLOW_UP_SORT
};
