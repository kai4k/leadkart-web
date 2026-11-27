/** The filter bar of the leads list: static config, so the page stays declarative. The options are the enums Go accepts. */
import type { FilterBarField } from '#lib/components/data/index.ts';
import { leadStageSchema } from './schemas';
import { STAGE_LABEL, TEMPERATURE_LABEL, TEMPERATURES } from './view-models';

/**
 * What the URL holds for the leads list (every value a string; `leadListParams` reads them). No owner: a member's id
 * never goes into the address bar, so the chosen owner is the page's own state.
 */
export type LeadUrlFilters = {
	q?: string;
	stage?: string;
	temperature?: string;
	source?: string;
};

export const LEAD_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'stage',
		label: 'Stage',
		type: 'select',
		options: leadStageSchema.options.map((s) => ({ value: s, label: STAGE_LABEL[s] }))
	},
	{
		key: 'temperature',
		label: 'Temperature',
		type: 'select',
		options: TEMPERATURES.map((t) => ({ value: t, label: TEMPERATURE_LABEL[t] }))
	},
	{
		key: 'source',
		label: 'Source',
		type: 'select',
		options: [
			{ value: 'purchased', label: 'Bought from the marketplace' },
			{ value: 'manual', label: 'Added by us' }
		]
	}
];
