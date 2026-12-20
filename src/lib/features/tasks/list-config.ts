/**
 * The tasks list's config (`ListConfig`, W3 lists spec §5): Go's `tasks.work_items` list (ADR 0089). The assignee and
 * the team are the page's own state (a member's id never goes in the URL), offered only to a person who may search for
 * a task's member.
 */
import type { Component } from 'svelte';
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import type { PageFiltersSchema, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import {
	PRIORITY_LABEL,
	STATE_OPTIONS,
	taskOptions,
	TYPE_LABEL,
	type TaskPageFilters,
	type TaskUrlFilters
} from './view-models';

const SORT: ListSortSpec = {
	options: [
		{ value: 'due:asc', label: 'Due (soonest first)' },
		{ value: 'created:desc', label: 'Newest first' },
		{ value: 'priority:desc', label: 'Most urgent first' }
	]
};

const FIELDS: FilterBarField[] = [
	{ key: 'state', label: 'State', type: 'multi-select', options: STATE_OPTIONS },
	{ key: 'type', label: 'Type', type: 'multi-select', options: taskOptions(TYPE_LABEL) },
	{
		key: 'priority',
		label: 'Priority',
		type: 'multi-select',
		options: taskOptions(PRIORITY_LABEL)
	},
	{ key: 'due', label: 'Due', type: 'date-range', presets: DAY_PRESETS }
];

/** The bar's fields; the people filters come with the member field, which only a person who may pick one is given. */
export const taskListFields = (member?: Component<MemberFieldProps>): FilterBarField[] =>
	member
		? [
				...FIELDS,
				{
					key: 'assignee',
					label: 'Assignee',
					type: 'member',
					member: { component: member, multiple: true }
				},
				{
					key: 'team',
					label: 'Team',
					type: 'member',
					member: { component: member, multiple: false }
				}
			]
		: FIELDS;

const URL_FILTERS: UrlFiltersSchema<TaskUrlFilters> = {
	state: { type: 'string[]', label: 'State' },
	type: { type: 'string[]', label: 'Type' },
	priority: { type: 'string[]', label: 'Priority' },
	open: { type: 'string', label: 'Open tasks' },
	due_from: { type: 'string', label: 'Due from' },
	due_to: { type: 'string', label: 'Due to' }
};

const PAGE_FILTERS: PageFiltersSchema<TaskPageFilters> = {
	assignee: { type: 'string[]', label: 'Assignee', member: true },
	team: { type: 'string', label: 'Team', member: true }
};

export const TASKS_LIST: ListConfig<TaskUrlFilters, TaskPageFilters> = {
	// Go's list registry key (`x-list-key`)
	key: 'tasks.work_items',
	fields: FIELDS,
	url: URL_FILTERS,
	// `open` has no bar field: the Open / All chips hold it
	accept: { ...filterAccept(FIELDS), open: (v) => v === 'true' || v === 'false' },
	page: PAGE_FILTERS,
	saved: {
		url: ['state', 'type', 'priority', 'open', 'due_from', 'due_to'],
		page: ['assignee', 'team']
	},
	sort: SORT
};
