/** The companies list's URL filter: static config, read by the list and by its first screen. */
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';

/** The URL's filter of the companies list: what `createUrlFilters` mirrors, and what the first screen reads. */
export const COMPANY_URL_FILTERS: UrlFiltersSchema<{ status: string | undefined }> = {
	status: { type: 'string', label: 'Status' }
};
