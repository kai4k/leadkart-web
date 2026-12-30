/** The company's call list (`/leads/calls`): Go's `crm.calls` list, its filter bar and sort. */
import { filterAccept, type FilterBarField, type ListConfig } from '#lib/components/data/index.ts';
import type { PageFiltersSchema, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import type { ListCompanyCallsParams } from './schemas';
import { CALL_OUTCOME_LABEL } from './view-models';

export type CallsUrlFilters = { from?: string; to?: string; outcome?: string };
export type CallsPageFilters = { logged_by?: string };

const CALL_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'logged',
		label: 'Date',
		type: 'date-range',
		urlKeys: { from: 'from', to: 'to' },
		presets: DAY_PRESETS
	},
	{
		key: 'outcome',
		label: 'Outcome',
		type: 'select',
		options: Object.entries(CALL_OUTCOME_LABEL).map(([value, label]) => ({ value, label }))
	}
];

const URL_FILTERS: UrlFiltersSchema<CallsUrlFilters> = {
	from: { type: 'string', label: 'From' },
	to: { type: 'string', label: 'To' },
	outcome: { type: 'string', label: 'Outcome' }
};

/** Who logged it: page state, never the URL (a member's id). */
const PAGE_FILTERS: PageFiltersSchema<CallsPageFilters> = {
	logged_by: { type: 'string', label: 'Logged by', member: true }
};

export const CALLS_LIST: ListConfig<CallsUrlFilters, CallsPageFilters> = {
	key: 'crm.calls',
	fields: CALL_FILTER_FIELDS,
	url: URL_FILTERS,
	accept: filterAccept(CALL_FILTER_FIELDS),
	page: PAGE_FILTERS,
	sort: {
		options: [
			{ value: 'logged:desc', label: 'Newest first' },
			{ value: 'logged:asc', label: 'Oldest first' }
		]
	}
};

/** Go requires both days: with none picked, this month up to today. `today` is a business day (YYYY-MM-DD). */
export function companyCallParams(
	url: CallsUrlFilters,
	page: CallsPageFilters,
	sort: string,
	today: string
): ListCompanyCallsParams {
	const to = url.to || today;
	return {
		from: url.from || `${to.slice(0, 8)}01`,
		to,
		outcome: url.outcome || undefined,
		logged_by: page.logged_by || undefined,
		sort
	};
}
