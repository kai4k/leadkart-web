import { seedList, seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { reportsRead, todayRead } from './queries';

type Context = FirstScreenContext<unknown, Record<string, string | undefined>>;

export function dailyReportsFirstScreen({ via }: Context): Seed[] {
	return [seedList(reportsRead('mine', via)), seedQuery(todayRead(via))];
}
