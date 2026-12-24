/**
 * What the Team app's first screen reads on the server (`#lib/api/first-screen.ts`): the members of the status and
 * filters its URL names, the active roles (each row names its member's roles) and who still reports to a leaver (the
 * rows' "Manager left" flag). The search box is page state, empty on a first load. The hierarchy's first screen is
 * its two top levels: the members with no manager, and those whose manager has left.
 */
import { seedList, seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { readUrlFilters } from '#lib/hooks/index.ts';
import { activeRolesRead } from '#lib/features/roles/index.ts';
import { leaverReportsRead, membersRead } from './queries';
import { orgLevelParams } from './view-models-hierarchy';
import { teamListParams } from './view-models-team';
import { TEAM_URL_FILTERS } from './filter-fields';

export function teamFirstScreen({
	url,
	via
}: FirstScreenContext<unknown, Record<string, string | undefined>>): Seed[] {
	const params = teamListParams({
		...readUrlFilters(TEAM_URL_FILTERS, url.searchParams),
		sort: url.searchParams.get('sort') ?? undefined
	});
	// the key the list builds with an empty search box (`q` absent)
	const members = membersRead(
		{ status: params.status, filters: { ...params.filters, q: undefined } },
		via
	);
	return [seedList(members), seedQuery(activeRolesRead(via)), seedQuery(leaverReportsRead(via))];
}

export function hierarchyFirstScreen({
	via
}: FirstScreenContext<unknown, Record<string, string | undefined>>): Seed[] {
	return [
		seedList(membersRead(orgLevelParams({ kind: 'roots' }), via)),
		seedList(membersRead(orgLevelParams({ kind: 'leavers' }), via))
	];
}
