/** The filter bar of the Due list: static config over the statuses Go accepts. */
import type { FilterBarField } from '#lib/components/data/index.ts';

/** What the URL holds for the Due list. */
export type DueUrlFilters = { status?: string };

export const DUE_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'status',
		label: 'Status',
		type: 'select',
		options: [
			{ value: 'overdue', label: 'Overdue' },
			{ value: 'due_today', label: 'Due today' },
			{ value: 'due_soon', label: 'Due soon' },
			{ value: 'not_due', label: 'Not due' }
		]
	}
];
