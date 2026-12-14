/** The filter bar of the Due list: static config over the statuses Go accepts. */
import type { FilterBarField } from '#lib/components/data/index.ts';
import { missingOptions } from '#lib/components/feedback/missing-options.ts';
import { OPENING_WORDS } from '#lib/components/feedback/opening-words.ts';

/** What the URL holds for the Due list. */
export type DueUrlFilters = { status?: string; bucket?: string; missing?: string };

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
	},
	{
		key: 'bucket',
		label: 'Days late',
		type: 'select',
		options: [
			{ value: 'not_due', label: 'Not yet due' },
			{ value: '1-30', label: '1 to 30 days' },
			{ value: '31-60', label: '31 to 60 days' },
			{ value: '61-90', label: '61 to 90 days' },
			{ value: '90+', label: 'Over 90 days' }
		]
	},
	// the opening bills an import landed without a field ("Complete your data" opens this, lane OA)
	{
		key: 'missing',
		label: 'Missing',
		type: 'select',
		options: missingOptions(OPENING_WORDS)
	}
];
