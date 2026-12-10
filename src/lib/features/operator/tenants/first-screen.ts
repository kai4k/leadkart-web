/**
 * What the Companies app's first screen reads on the server (`#lib/api/first-screen.ts`): the companies of the status
 * its URL names, the list pane's one page (its status chips' counts ride it). The search box is page state, empty on a
 * first load.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { readUrlFilters, type UrlFiltersSchema } from '#lib/hooks/index.ts';
import { companiesRead } from './queries';
import { companyStatusOf } from './view-models';

/** The URL's filter of the companies list: what `createUrlFilters` mirrors, and what the first screen reads. */
export const COMPANY_URL_FILTERS: UrlFiltersSchema<{ status: string | undefined }> = {
	status: { type: 'string', label: 'Status' }
};

export function companiesFirstScreen({
	url,
	via
}: FirstScreenContext<unknown, Record<string, string | undefined>>): Seed[] {
	const { status } = readUrlFilters(COMPANY_URL_FILTERS, url.searchParams);
	// the key the list builds with an empty search box (`q` absent)
	return [
		seedList(companiesRead({ status: companyStatusOf(status) ?? undefined, q: undefined }, via))
	];
}
