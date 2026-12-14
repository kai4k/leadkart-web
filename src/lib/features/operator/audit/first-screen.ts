/**
 * What the platform-access trail's first screen reads on the server (`#lib/api/first-screen.ts`): its first page,
 * unfiltered (the company and day filters are page state).
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { platformAccessRead } from './queries';
import { accessFilters } from './view-models';

export function platformAccessFirstScreen({
	via
}: FirstScreenContext<unknown, Record<string, string | undefined>>): Seed[] {
	return [seedList(platformAccessRead(accessFilters('', { start: '', end: '' }), via))];
}
