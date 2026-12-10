/**
 * What the Leads app's first screen reads on the server (`#lib/api/first-screen.ts`): the first page of the open view,
 * with the filters its URL holds, so the rows are in the HTML. The owner and the name search are page state, empty
 * on a first load.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { readUrlFilters } from '#lib/hooks/index.ts';
import { canAny, P, type Capabilities } from '#lib/features/auth/index.ts';
import { LEAD_URL_ACCEPT, LEAD_URL_FILTERS } from './filter-fields';
import { leadsListRead } from './queries';
import { leadListParams, leadViews, type LeadView } from './view-models';

type Caps = Capabilities | null | undefined;

/** The views a caller may read, by whether they hold any of some permissions (`session.canAny`, or the layout's). */
export function leadViewsFor(holdsAny: (...permissions: string[]) => boolean) {
	return leadViews({
		readUnassigned: holdsAny(P.crmLeadsReadUnassigned),
		readTeamOrAll: holdsAny(P.crmLeadsReadTeam, P.crmLeadsReadAll)
	});
}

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
	return [seedList(leadsListRead(leadListParams(view, filters, me), via))];
}
