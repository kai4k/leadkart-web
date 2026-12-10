/**
 * What the account settings' Sessions section reads first on the server (`#lib/api/first-screen.ts`): the caller's
 * active session families.
 */
import { seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { mySessionsRead } from './queries';

export function mySessionsFirstScreen({
	via
}: FirstScreenContext<unknown, Record<string, string | undefined>>): Seed[] {
	return [seedQuery(mySessionsRead(via))];
}
