/**
 * What the follow-ups worklist reads on the server (`#lib/api/first-screen.ts`): its first page, with the filters and
 * the sort the URL holds, so the rows are in the HTML. The members, the team and the typed search are page state, empty
 * on a first load. A mode held in page state (Home's "View all" of My reminders, `responsible=me` for a manager) is not
 * in the seed: a load cannot read `page.state`, so that list's seed misses and the client query takes over.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { canAny, P, type Capabilities } from '#lib/features/auth/index.ts';
import { readListSort, readUrlFilters } from '#lib/hooks/index.ts';
import { followUpsRead } from '../queries';
import { FOLLOW_UP_SORT, FOLLOW_UP_URL_FILTERS, FOLLOW_UPS_LIST } from './list-config';
import { followUpListParams } from './view-models';

type Caps = Capabilities | null | undefined;

export function followUpsFirstScreen({
	data,
	url,
	via
}: FirstScreenContext<{ capabilities?: Caps; inTenantContext?: boolean }>): Seed[] {
	const filters = readUrlFilters(FOLLOW_UP_URL_FILTERS, url.searchParams, {
		accept: FOLLOW_UPS_LIST.accept
	});
	// who reads no team's leads sees the reminders that remind them: the same rule as the page's
	const mine = !canAny(
		data.capabilities,
		[P.crmLeadsReadTeam, P.crmLeadsReadAll],
		data.inTenantContext === true
	);
	const sort = readListSort(FOLLOW_UP_SORT, url.searchParams);
	return [seedList(followUpsRead(followUpListParams(filters, {}, sort, { mine }), via))];
}
