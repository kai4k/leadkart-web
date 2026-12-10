/**
 * What the activity feeds read first on the server (`#lib/api/first-screen.ts`): a company's feed, its first page
 * unfiltered (the actor and day filters are page state; the company is the layout's `data.tenant`), and the caller's
 * own feed, its first page.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { myActivityRead, tenantActivityRead } from './queries';
import { activityParams } from './view-models';

export function tenantActivityFirstScreen({
	data,
	via
}: FirstScreenContext<{ tenant: { id: string } }, Record<string, string | undefined>>): Seed[] {
	return [
		seedList(tenantActivityRead(data.tenant.id, activityParams('', { start: '', end: '' }), via))
	];
}

export function myActivityFirstScreen({
	via
}: FirstScreenContext<unknown, Record<string, string | undefined>>): Seed[] {
	return [seedList(myActivityRead(via))];
}
