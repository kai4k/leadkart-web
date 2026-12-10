/**
 * What a company's activity feed reads first on the server (`#lib/api/first-screen.ts`): its first page, unfiltered
 * (the actor and day filters are page state). The company is the layout's (`data.tenant`).
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { dayRangeInstants, type DayRange } from '#lib/utils/day-range.ts';
import type { ActivityParams } from './api';
import { tenantActivityRead } from './queries';

/** The feed's filter as Go reads it: who did it, and the chosen days as instants. */
export function activityParams(actor: string, range: DayRange): ActivityParams {
	return { actor: actor || undefined, ...dayRangeInstants(range) };
}

export function tenantActivityFirstScreen({
	data,
	via
}: FirstScreenContext<{ tenant: { id: string } }, Record<string, string | undefined>>): Seed[] {
	return [
		seedList(tenantActivityRead(data.tenant.id, activityParams('', { start: '', end: '' }), via))
	];
}
