/**
 * What the People app's first screens read on the server (`#lib/api/first-screen.ts`). The staff email-change queue's
 * is its first page, unfiltered (the approver filter is page state). The persons directory has none: it lists what a
 * search finds, and a first load has nothing typed.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { staffEmailChangesRead } from './queries';

export function staffEmailChangesFirstScreen({
	via
}: FirstScreenContext<unknown, Record<string, string | undefined>>): Seed[] {
	return [seedList(staffEmailChangesRead(undefined, via))];
}
