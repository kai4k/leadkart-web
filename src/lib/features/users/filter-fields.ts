/** The Team list's URL filters: static config, read by the list and by its first screen. */
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';
import type { TeamUrlFilters } from './view-models-team';

/** The URL's filters of the Team list: what `createUrlFilters` mirrors, and what the first screen reads. */
export const TEAM_URL_FILTERS: UrlFiltersSchema<TeamUrlFilters> = {
	status: { type: 'string', label: 'Status' },
	line: { type: 'string', label: 'Reporting line' },
	role: { type: 'string', label: 'Role' },
	import: { type: 'string', label: 'Import' },
	type: { type: 'string', label: 'Employment type' },
	department: { type: 'string', label: 'Department' }
};
