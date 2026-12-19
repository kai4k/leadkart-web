/**
 * What the Leads app's first screen reads on the server (`#lib/api/first-screen.ts`): the first page of the open view,
 * with the filters and the sort its URL holds, so the rows are in the HTML. The owners, the team and the typed search
 * are page state, empty on a first load.
 */
import { seedList, seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { readListSort, readUrlFilters } from '#lib/hooks/index.ts';
import { canAny, P, type Capabilities } from '#lib/features/auth/index.ts';
import { distributionRead } from './distribution/queries';
import { LEAD_URL_ACCEPT, LEAD_URL_FILTERS } from './filter-fields';
import { leadSort } from './list-config';
import { leadsListRead } from './queries';
import { leadListParams, type LeadView } from './view-models';
import { leadViewsFor } from './views';

type Caps = Capabilities | null | undefined;

export function leadsFirstScreen({
	data,
	url,
	params,
	via
}: FirstScreenContext<
	{ capabilities?: Caps; inTenantContext?: boolean },
	{ view: string }
>): Seed[] {
	const view = params.view as LeadView;
	// a view this person may not read lists nothing (the page says so): nothing to read
	const offered = leadViewsFor((...p) =>
		canAny(data.capabilities, p, data.inTenantContext === true)
	);
	if (!offered.some((v) => v.id === view)) return [];
	const filters = readUrlFilters(LEAD_URL_FILTERS, url.searchParams, { accept: LEAD_URL_ACCEPT });
	const me = data.capabilities?.membership_id ?? '';
	const sort = readListSort(leadSort(view, url.searchParams), url.searchParams);
	return [seedList(leadsListRead(leadListParams(view, filters, me, {}, sort), via))];
}

/** The distribution rules, for whoever may read them. */
export function distributionFirstScreen({
	data,
	via
}: FirstScreenContext<{ capabilities?: Caps; inTenantContext?: boolean }>): Seed[] {
	const may = canAny(
		data.capabilities,
		[P.crmDistributionRulesManage, P.crmLeadsAssign],
		data.inTenantContext === true
	);
	return may ? [seedQuery(distributionRead(via))] : [];
}
