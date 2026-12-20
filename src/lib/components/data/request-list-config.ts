/**
 * The list config and params shared by the queues of requests waiting on a decision (discounts, write-offs,
 * permissions; ADR 0089): sorted by when it was asked, filtered by the day, and, in an approver's queue, by who asked.
 */
import type { Component } from 'svelte';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import type { PageFiltersSchema, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { filterAccept, type FilterBarField, type MemberFieldProps } from './FilterBar.svelte';
import type { ListConfig, ListSortSpec } from './list-config';

export type RequestUrlFilters = { created_from?: string; created_to?: string };
export type RequestPageFilters = { requester?: string[] };

/** Go's default for a queue: what has waited longest comes first. */
const OLDEST = 'created:asc';
/** Go's cap on `requester` (§5bs). */
const MAX_REQUESTERS = 25;

export interface RequestListParams extends RequestUrlFilters {
	sort?: string;
	requester?: string[];
}

const FIELDS: FilterBarField[] = [
	{ key: 'created', label: 'Asked', type: 'date-range', presets: DAY_PRESETS }
];
export const REQUEST_URL_FILTERS: UrlFiltersSchema<RequestUrlFilters> = {
	created_from: { type: 'string', label: 'Asked from' },
	created_to: { type: 'string', label: 'Asked to' }
};
const PAGE_FILTERS: PageFiltersSchema<RequestPageFilters> = {
	requester: { type: 'string[]', label: 'Requester', member: true }
};

export function requestListConfig({
	key,
	requester
}: {
	/** Go's list registry key (`x-list-key`) */
	key: string;
	requester: boolean;
}): ListConfig<RequestUrlFilters, RequestPageFilters> & { sort: ListSortSpec } {
	return {
		key,
		fields: FIELDS,
		url: REQUEST_URL_FILTERS,
		accept: filterAccept(FIELDS),
		page: requester ? PAGE_FILTERS : undefined,
		// a view keeps the day range and, in an approver's queue, who asked (BFF §5bv)
		saved: {
			url: ['created_from', 'created_to'],
			...(requester ? { page: ['requester'] } : {})
		},
		sort: {
			options: [
				{ value: OLDEST, label: 'Oldest first (waiting longest)' },
				{ value: 'created:desc', label: 'Newest first' }
			]
		}
	};
}

/** The requester picker of a queue (the users feature's member field, handed in by the route). */
export const requesterField = (component: Component<MemberFieldProps>): FilterBarField => ({
	key: 'requester',
	label: 'Requester',
	type: 'member',
	member: { component, multiple: true }
});

/** What Go is asked: its default order and an empty filter are left out, so the plain queue is one cache entry. */
export function requestListParams(
	filters: RequestUrlFilters,
	requester: string[] | undefined,
	sort: string | undefined
): RequestListParams {
	return {
		...(sort && sort !== OLDEST ? { sort } : {}),
		...(requester?.length ? { requester: requester.slice(0, MAX_REQUESTERS) } : {}),
		...(filters.created_from ? { created_from: filters.created_from } : {}),
		...(filters.created_to ? { created_to: filters.created_to } : {})
	};
}

/** A plain read keys as the box alone; a filtered or sorted one adds what Go was asked. */
export const paramsKey = (params: RequestListParams): [] | [RequestListParams] =>
	Object.keys(params).length > 0 ? [params] : [];
