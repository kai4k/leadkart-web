/**
 * What the Roles app's first screen reads on the server (`#lib/api/first-screen.ts`): the roles of the status its URL
 * names, the list pane's one page.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { readUrlFilters } from '#lib/hooks/index.ts';
import { rolesPageRead } from './queries';
import { roleStatusOf } from './view-models';
import { ROLE_URL_FILTERS } from './filter-fields';

export function rolesFirstScreen({
	url,
	via
}: FirstScreenContext<unknown, Record<string, string | undefined>>): Seed[] {
	const { status } = readUrlFilters(ROLE_URL_FILTERS, url.searchParams);
	return [seedList(rolesPageRead(roleStatusOf(status), via))];
}
