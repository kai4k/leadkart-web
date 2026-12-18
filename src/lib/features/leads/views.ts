/**
 * The lead views a caller may read: the section nav lists them (`LeadsApp`), and the first screen reads only one of
 * them (`first-screen.ts`). By whether the caller holds any of some permissions: `session.canAny` in the page, the
 * layout's capabilities in a load.
 */
import { resolve } from '$app/paths';
import { P } from '#lib/features/auth/index.ts';
import { leadViews, type LeadNavId } from './view-models';

/** Where a nav entry goes: a list of leads (`/leads/{view}`) or the follow-ups worklist (`/leads/followups`). */
export const leadNavHref = (id: LeadNavId) =>
	id === 'followups'
		? resolve('/(app)/leads/followups/[[id=uuid]]', {})
		: resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view: id });

export function leadViewsFor(holdsAny: (...permissions: string[]) => boolean) {
	return leadViews({
		readUnassigned: holdsAny(P.crmLeadsReadUnassigned),
		readTeamOrAll: holdsAny(P.crmLeadsReadTeam, P.crmLeadsReadAll)
	});
}
