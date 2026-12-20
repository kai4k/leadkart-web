/**
 * The permission requests list's config (`ListConfig`), read by `createListState` in the Approvals page and by its first
 * screen. Only the approver's box filters and re-orders (Go refuses both on the caller's own requests): the days are in
 * the URL, the requester is a page filter (a member id never goes into the address bar).
 */
import { filterAccept, type FilterBarField } from '#lib/components/data/FilterBar.svelte';
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';
import { MemberFilterField } from '#lib/features/users/member-filter.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import type {
	PermissionRequestBox,
	PermissionRequestPageFilters,
	PermissionRequestUrlFilters
} from './view-models';

const FIELDS: FilterBarField[] = [
	{
		key: 'requester',
		label: 'Requester',
		type: 'member',
		member: { component: MemberFilterField, multiple: true }
	},
	{ key: 'created', label: 'Asked on', type: 'date-range', presets: DAY_PRESETS }
];

const URL_FILTERS: UrlFiltersSchema<PermissionRequestUrlFilters> = {
	created_from: { type: 'string', label: 'Asked from' },
	created_to: { type: 'string', label: 'Asked to' }
};

/** Go's offered sorts of each box (§5bs): the queue oldest first, your own requests newest first only. */
const SORTS: Record<PermissionRequestBox, ListSortSpec> = {
	queue: {
		options: [
			{ value: 'created:asc', label: 'Oldest first' },
			{ value: 'created:desc', label: 'Newest first' }
		]
	},
	mine: { options: [{ value: 'created:desc', label: 'Newest first' }] }
};

export const permissionRequestSort = (box: PermissionRequestBox): ListSortSpec => SORTS[box];

export const PERMISSION_REQUESTS_LIST: ListConfig<
	PermissionRequestUrlFilters,
	PermissionRequestPageFilters
> = {
	key: 'identity.permission_requests',
	fields: FIELDS,
	url: URL_FILTERS,
	accept: filterAccept(FIELDS),
	page: { requester: { type: 'string[]', label: 'Requester', member: true } },
	sort: (view) => permissionRequestSort(view as PermissionRequestBox)
};
