/**
 * The lead views a caller may read: the section nav lists them (`LeadsApp`), and the first screen reads only one of
 * them (`first-screen.ts`). By whether the caller holds any of some permissions: `session.canAny` in the page, the
 * layout's capabilities in a load.
 */
import { resolve } from '$app/paths';
import { listViews, type Caps } from '#lib/config/nav.ts';
import { P } from '#lib/features/auth/index.ts';
import { leadViews, type LeadNavId } from './view-models';

/** Where a nav entry goes: a list of leads (`/leads/{view}`) or the follow-ups worklist (`/leads/followups`). */
const leadNavHref = (id: LeadNavId) =>
	id === 'followups'
		? resolve('/(app)/leads/followups/[[id=uuid]]', {})
		: resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view: id });

/**
 * The section nav of Leads: the list views the caller may read (and the follow-ups worklist), then the Import inbox and
 * the distribution Rules (their entries in `nav.ts` decide who; never inside a company's scope). A leaf: the inbox page
 * reads it without the app's own code.
 */
export function leadSectionViews(
	holdsAny: (...permissions: string[]) => boolean,
	caps: Caps,
	inTenantContext = false
) {
	const lists = leadViewsFor(holdsAny).map((v) => ({ href: leadNavHref(v.id), label: v.label }));
	return listViews(
		'leads',
		lists,
		['leadsCalls', 'leadsImportInbox', 'leadsRules', 'leadsSettings'],
		caps,
		inTenantContext
	);
}

/** The accessible name of the Leads section nav. */
export const LEADS_NAV_LABEL = 'Lead views';

export function leadViewsFor(holdsAny: (...permissions: string[]) => boolean) {
	return leadViews({
		readUnassigned: holdsAny(P.crmLeadsReadUnassigned),
		readTeamOrAll: holdsAny(P.crmLeadsReadTeam, P.crmLeadsReadAll)
	});
}
