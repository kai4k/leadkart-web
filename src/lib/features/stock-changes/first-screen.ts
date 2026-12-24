/** What the Approvals app's Stock changes section reads first on the server (`#lib/api/first-screen.ts`). */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { stockChangesRead } from './queries';
import { STOCK_CHANGE_BOXES } from './view-models';

export function stockChangesFirstScreen({
	params,
	via
}: FirstScreenContext<unknown, { box: keyof typeof STOCK_CHANGE_BOXES }>): Seed[] {
	return [seedList(stockChangesRead(STOCK_CHANGE_BOXES[params.box], via))];
}
