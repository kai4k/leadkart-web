/** What `/inventory/counts` reads first on the server (`#lib/api/first-screen.ts`): the list pane's one page. */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { stockCountsRead } from './queries';

export function stockCountsFirstScreen({ via }: FirstScreenContext<unknown>): Seed[] {
	return [seedList(stockCountsRead(via))];
}
