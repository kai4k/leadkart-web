/**
 * The permission requests list's config (`ListConfig`), read by `createListState` in the Approvals page and by its first
 * screen. Only the approver's box filters and re-orders (Go refuses both on the caller's own requests): the days are in
 * the URL, the requester is a page filter (a member id never goes into the address bar).
 */
import {
	filterAccept,
	type FilterBarField,
	type MemberFieldProps
} from '#lib/components/data/FilterBar.svelte';
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';
import type { Component } from 'svelte';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import type {
	PermissionRequestBox,
	PermissionRequestPageFilters,
	PermissionRequestUrlFilters
} from './view-models';

const FIELDS: FilterBarField[] = [
	{ key: 'created', label: 'Asked on', type: 'date-range', presets: DAY_PRESETS }
];

/** The bar's fields, the requester first: the member field is handed in by the route (a feature never imports another). */
export const permissionRequestFields = (
	memberField: Component<MemberFieldProps>
): FilterBarField[] => [
	{
		key: 'requester',
		label: 'Requester',
		type: 'member',
		member: { component: memberField, multiple: true }
	},
	...FIELDS
];

export const PERMISSION_REQUEST_URL_FILTERS: UrlFiltersSchema<PermissionRequestUrlFilters> = {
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
	url: PERMISSION_REQUEST_URL_FILTERS,
	accept: filterAccept(FIELDS),
	page: { requester: { type: 'string[]', label: 'Requester', member: true } },
	sort: (view) => permissionRequestSort(view as PermissionRequestBox)
};
