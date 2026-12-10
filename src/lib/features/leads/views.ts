/**
 * The lead views a caller may read: the section nav lists them (`LeadsApp`), and the first screen reads only one of
 * them (`first-screen.ts`). By whether the caller holds any of some permissions: `session.canAny` in the page, the
 * layout's capabilities in a load.
 */
import { P } from '#lib/features/auth/index.ts';
import { leadViews } from './view-models';

export function leadViewsFor(holdsAny: (...permissions: string[]) => boolean) {
	return leadViews({
		readUnassigned: holdsAny(P.crmLeadsReadUnassigned),
		readTeamOrAll: holdsAny(P.crmLeadsReadTeam, P.crmLeadsReadAll)
	});
}
