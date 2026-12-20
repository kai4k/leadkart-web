/**
 * The Targets list: web-only (Go registers the key with `team` as its page key). The band is in the URL; the team is a
 * member, so a page filter. The sorts order the rows of the loaded period in the browser, the reporting tree first.
 */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { ListConfig } from '#lib/components/data/list-config.ts';
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';

export type TargetsUrl = { band?: string };
export type TargetsPage = { team?: string };

const TARGET_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'band',
		label: 'Achievement',
		type: 'select',
		options: [
			{ value: 'below', label: 'Below 80%' },
			{ value: 'on_track', label: 'On track (80–99%)' },
			{ value: 'above', label: 'Target met' }
		]
	}
];

const TARGET_URL_FILTERS: UrlFiltersSchema<TargetsUrl> = {
	band: { type: 'string', label: 'Achievement' }
};

export const TARGETS_LIST: ListConfig<TargetsUrl, TargetsPage> = {
	key: 'targets.targets',
	fields: TARGET_FILTER_FIELDS,
	url: TARGET_URL_FILTERS,
	accept: filterAccept(TARGET_FILTER_FIELDS),
	page: { team: { type: 'string', label: 'Team', member: true } },
	// Go registers no sort for this web-only list
	saved: { page: ['team'], sort: false },
	sort: {
		options: [
			{ value: 'team:asc', label: 'Team order' },
			{ value: 'achievement:desc', label: 'Achievement high to low' },
			{ value: 'name:asc', label: 'Name A to Z' }
		]
	}
};
